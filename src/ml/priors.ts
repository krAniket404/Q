/**
 * A starting guess for what a week of spending looks like, used only to steady the numbers when a user has little history.
 * IT IS AN ASSUMPTION, NOT A MEASUREMENT: evenings and weekends heavier, small hours quiet, Friday/Saturday nights a little busier.
 * Once the alpha has real data, replace the weights below with the average of your testers' own profiles.
 */
import { BLOCKS } from './riskProfile';

//                         0-2   2-4   4-6   6-8   8-10  10-12 12-14 14-16 16-18 18-20 20-22 22-24
const HOUR_WEIGHT = [0.10, 0.03, 0.03, 0.15, 0.50, 0.80, 1.00, 0.80, 0.90, 1.20, 1.50, 0.90];
//                       Sun   Mon   Tue   Wed   Thu   Fri   Sat
const DAY_WEIGHT = [1.25, 0.90, 0.90, 0.90, 1.00, 1.20, 1.35];

function build(): number[][] {
  const raw = DAY_WEIGHT.map((dw, d) => HOUR_WEIGHT.map((hw, b) => {
    const lateNight = (b === 0 || b === BLOCKS - 1) && (d === 5 || d === 6);
    return dw * hw * (lateNight ? 1.6 : 1);
  }));
  const total = raw.reduce((s, row) => s + row.reduce((a, v) => a + v, 0), 0);
  return raw.map(row => row.map(v => v / total));
}

/** POPULATION_PRIOR[weekday][block] is the share of a whole week's spending expected in that slot. Sums to 1. */
export const POPULATION_PRIOR: number[][] = build();
