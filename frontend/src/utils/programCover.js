import homeCover from '@/img/club/home.webp'
import enduranceCover from '@/img/club/endurance.webp'
import strengthCover from '@/img/club/strength.webp'
import fitnessCover from '@/img/club/workout.webp'

/** Illustrative covers selected by program type. The current catalog has no cover field. */
export function programCover(program) {
  const title = program.title || ''
  const goal = program.goal || ''
  if (goal === 'endurance' || /выносливость|бег|[0-9] км/i.test(goal + ' ' + title))
    return enduranceCover
  if (/дом|мобильность|растяжка|пилатес/i.test(title) || goal === 'weight_loss') return homeCover
  if (['strength', 'muscle_gain'].includes(goal) || /сил|мышц|штанг/i.test(goal + ' ' + title))
    return strengthCover
  return fitnessCover
}
