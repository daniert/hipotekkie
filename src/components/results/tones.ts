import type { Verdict } from '../../utils/results';

/** Text + tinted background per verdict tone. */
export const TONE_CLASSES: Record<Verdict['tone'], string> = {
  green: 'bg-ok-soft text-ok',
  amber: 'bg-warn-soft text-warn',
  red: 'bg-bad-soft text-bad',
};

/** Colour of a figure that may be over a limit. */
export const levelClass = (value: number, warnAbove: number, badAbove = Infinity) =>
  value > badAbove ? 'font-semibold text-bad' : value > warnAbove ? 'font-semibold text-warn' : 'text-ok';
