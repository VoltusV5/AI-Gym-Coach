import hashlib
import json
import logging
import os
import random
from pathlib import Path
from typing import Any, Dict, List, Optional

import pandas as pd
from catboost import CatBoostClassifier
from fastapi import Body, FastAPI, HTTPException

from plan_service import create_router

logger = logging.getLogger("ai_gym_coach_ml")
logging.basicConfig(level=logging.INFO)

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_MODEL_VERSION = "catboost-v0-planner-v2"
FEATURE_SCHEMA_VERSION = "profile-v2"

programs: List[Dict[str, Any]] = []
_dataset_path = BASE_DIR / "dataset/dataset.jsonlines"
if _dataset_path.exists():
    with _dataset_path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                programs.append(json.loads(line)["output"])

app = FastAPI(title="AI-Gym-Coach ML Service", version="v2")

reverse_map = {
    0: "Фулбади",
    1: "ВерхНиз",
    2: "Тяни-толкай",
    3: "Пуш-пул-ноги",
    4: "Сплит",
}


def _compute_sha256(file_path: Path) -> str:
    digest = hashlib.sha256()
    with file_path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _resolve_model_path() -> Optional[Path]:
    env_path = os.environ.get("ML_MODEL_PATH", "").strip()
    if env_path:
        candidate = Path(env_path)
        if not candidate.is_absolute():
            candidate = BASE_DIR / candidate
        return candidate if candidate.exists() else None

    for candidate in (
        BASE_DIR / "models/model/workout_model.cbm",
        BASE_DIR / "workout_model.cbm",
    ):
        if candidate.exists():
            return candidate
    return None


def load_catboost_artifact() -> tuple[Optional[CatBoostClassifier], Optional[str], str]:
    """Воспроизводимо загружает артефакт CatBoost с проверкой SHA-256 при заданном хэше."""
    model_version = os.environ.get("ML_MODEL_VERSION", DEFAULT_MODEL_VERSION).strip() or DEFAULT_MODEL_VERSION
    expected_sha = os.environ.get("ML_MODEL_SHA256", "").strip().lower()
    model_path = _resolve_model_path()

    if model_path is None:
        logger.warning("Артефакт модели CatBoost не найден; активен fallback на правила.")
        return None, None, model_version

    try:
        actual_sha = _compute_sha256(model_path)
        if expected_sha and actual_sha.lower() != expected_sha:
            logger.error(
                "Несовпадение SHA-256 артефакта модели (ожидалось %s, получено %s); модель не загружена.",
                expected_sha,
                actual_sha,
            )
            return None, actual_sha, model_version

        classifier = CatBoostClassifier()
        classifier.load_model(str(model_path))
        logger.info(
            "Загружена модель CatBoost (version=%s, sha256=%s) из %s",
            model_version,
            actual_sha[:12],
            model_path,
        )
        return classifier, actual_sha, model_version
    except Exception as exc:
        logger.warning(
            "Не удалось загрузить артефакт модели (%s); используем резервную логику.",
            exc,
        )
        return None, None, model_version


_catboost_model, _model_sha256, _active_model_version = load_catboost_artifact()
model = _catboost_model


def get_random_program(programs: List[Dict[str, Any]], split_name: str, days: List[Any]) -> Optional[Dict[str, Any]]:
    """Возвращает случайную программу тренировок из датасета по предсказанному сплиту и числу дней."""
    filtered = [
        p
        for p in programs
        if p.get("тип_сплита") == split_name and len(p.get("еженедельный_план", [])) == len(days)
    ]
    if not filtered:
        return None
    return random.choice(filtered)


def predict(data: Dict[str, Any]):
    """Legacy-предсказание сплита и списка дней по профилю пользователя."""
    mapped = {
        "возраст": data.get("age", data.get("возраст", 30)),
        "рост": data.get("height_cm", data.get("рост", 175)),
        "вес": data.get("weight_kg", data.get("вес", 75)),
    }

    gender = str(data.get("gender", data.get("пол", "м"))).lower()
    mapped["пол"] = "ж" if any(x in gender for x in ["жен", "female", "ж"]) else "м"

    activity = data.get("activity_level", data.get("тип_активности", "Средняя активность"))
    if isinstance(activity, str) and "(" in activity:
        activity = activity.split("(")[0].strip()
    mapped["тип_активности"] = activity

    injuries = data.get("injuries_notes", data.get("травмы_или_болезни", False))
    if isinstance(injuries, bool):
        mapped["травмы_или_болезни"] = "да" if injuries else "нет"
    else:
        mapped["травмы_или_болезни"] = "да" if str(injuries).lower() in ["true", "да", "1", "yes"] else "нет"

    goal = data.get("goal", data.get("цель", "Набрать мышцы"))
    if goal == "Сбросить вес":
        goal = "Скинуть вес"
    mapped["цель"] = goal

    fitness = str(data.get("fitness_level", data.get("уровень_подготовки", "любитель"))).lower()
    if any(x in fitness for x in ["новичок", "beginner"]):
        mapped["уровень_подготовки"] = "новичок"
    elif any(x in fitness for x in ["продвинутый", "advanced"]):
        mapped["уровень_подготовки"] = "продвинутый"
    else:
        mapped["уровень_подготовки"] = "любитель"

    days = data.get("training_days_map", data.get("дни_тренировок", ["Пн", "Ср", "Пт"]))

    df = pd.DataFrame([mapped])
    df["пол_num"] = df["пол"].map({"м": 0, "ж": 1})
    df["травмы_num"] = df["травмы_или_болезни"].map({"нет": 0, "да": 1})
    df["уровень_num"] = df["уровень_подготовки"].map({"новичок": 0, "любитель": 1, "продвинутый": 2})

    features = df[
        ["возраст", "рост", "вес", "пол_num", "тип_активности", "травмы_num", "цель", "уровень_num"]
    ]

    fallback_split = "Фулбади" if len(days) <= 3 else ("ВерхНиз" if len(days) == 4 else "Пуш-пул-ноги")
    if _catboost_model is not None:
        try:
            raw_pred = _catboost_model.predict(features)
            val = raw_pred[0][0] if hasattr(raw_pred[0], "__getitem__") else raw_pred[0]
            if isinstance(val, str) and val in reverse_map.values():
                return val, days
            pred_idx = int(float(val))
            return reverse_map.get(pred_idx, fallback_split), days
        except Exception as exc:
            logger.warning("Ошибка предсказания CatBoost (%s); используем правило по дням.", exc)

    return fallback_split, days

@app.post("/plan/user")
async def plan_user(user: Dict[str, Any] = Body(default_factory=dict)) -> Dict[str, Any]:
    if user:
        logger.info("POST /plan/user keys: %s", list(user.keys())[:12])
    split_name, days = predict(user)
    program = get_random_program(programs=programs, split_name=split_name, days=days)
    if program is None:
        raise HTTPException(status_code=404, detail="Suitable workout program not found")
    return program

@app.get("/health")
def health_check():
    return {
        "ok": True,
        "model_loaded": _catboost_model is not None,
        "model_version": _active_model_version if _catboost_model is not None else "rules-v1",
        "feature_schema_version": FEATURE_SCHEMA_VERSION,
        "model_sha256": _model_sha256,
    }


app.include_router(create_router(predict, programs))
