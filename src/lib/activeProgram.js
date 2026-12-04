// Resolves which program data the live tabs should use. An imported program
// carries its full data bundle on `activeProg.data` (self-contained), which
// overrides the built-in defaults, falling back to defaults for any section the
// imported PDF did not contain (null) or when no import is active.

import { SPLIT, WK } from '../data/workouts';
import { TM, OM, TGT } from '../data/meals';
import { SUPPS } from '../data/supplements';
import { FDB } from '../data/foods';

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const IDENTITY_ORDER = [0, 1, 2, 3, 4, 5, 6];

// A program's day order: order[weekday] = the workout slot done on that weekday
// (0 = Monday). Slots are the program's original day indexes, so exercise logs
// keyed by slot follow a workout when it moves to another weekday.
export function getDayOrder(activeProg) {
  const o = activeProg?.data?.dayOrder;
  const valid = Array.isArray(o) && o.length === 7 &&
    IDENTITY_ORDER.every((i) => o.includes(i));
  return valid ? o : IDENTITY_ORDER;
}

// The week as the user sees it: each weekday with the workout assigned to it.
function orderDays(split, order) {
  return order.map((slot, i) => ({ ...(split[slot] || split[i]), day: DAY_NAMES[i], slot }));
}

// activeProg: the active program object from state. When it was imported from a
// PDF, activeProg.imported is true and activeProg.data holds the bundle
// { split, wk, trainingMeals, offMeals, targets, supps, foods }.
export function resolveProgramData(activeProg) {
  const d = activeProg?.imported ? activeProg.data : null;
  const ORDER = getDayOrder(activeProg);

  if (!d) {
    return { SPLIT, WK, TM, OM, TGT, SUPPS, FDB, ORDER, DAYS: orderDays(SPLIT, ORDER) };
  }

  return {
    ORDER,
    DAYS: orderDays(d.split || SPLIT, ORDER),
    SPLIT: d.split || SPLIT,
    WK: d.wk || WK,
    TM: d.trainingMeals || TM,
    OM: d.offMeals || OM,
    TGT: d.targets || TGT,
    SUPPS: d.supps || SUPPS,
    // Merge built-in foods with imported custom foods (imported wins on name clash).
    FDB: { ...FDB, ...(d.foods || {}) },
  };
}
