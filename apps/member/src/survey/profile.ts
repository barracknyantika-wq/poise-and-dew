import type { SurveyAnswers } from './api';
import {
  FREQUENCY_OPTIONS,
  HAIR_PATTERN_OPTIONS,
  NAIL_OPTIONS,
  POROSITY_OPTIONS,
  SCALP_OPTIONS,
  SKIN_OPTIONS,
  labelOf,
} from './content';

export interface ProfileGroup {
  group: 'skin' | 'hair' | 'nails' | 'goals';
  label: string;
  chips: string[];
}

/** Short chip words for the goals (the survey shows Paula's full sentences). */
const GOAL_CHIPS: Record<string, string> = {
  calendar: 'Beauty calendar',
  regimen: 'Best regimen',
  schedule: 'Organized schedule',
  consistency: 'Consistency',
  community: 'Community',
  performance: 'Product performance',
  elegant: 'Elegant routine',
};

/** The chip for a group she has not answered. */
export const NOT_ANSWERED = 'Not answered yet';

const compact = (items: (string | null)[]) => items.filter((x): x is string => Boolean(x));

/** "Your beauty profile" on Me, from her answers. Empty groups say so kindly. */
export function beautyProfile(answers: SurveyAnswers | null): ProfileGroup[] {
  const a = answers;
  const hairFreq = labelOf(FREQUENCY_OPTIONS, a?.hairFrequency);
  const nailFreq = labelOf(FREQUENCY_OPTIONS, a?.nailFrequency);
  const groups: ProfileGroup[] = [
    { group: 'skin', label: 'Skin', chips: compact([labelOf(SKIN_OPTIONS, a?.skinType)]) },
    {
      group: 'hair',
      label: 'Hair',
      chips: compact([
        a?.hairType
          ? `Type ${labelOf(HAIR_PATTERN_OPTIONS, a.hairType) ?? a.hairType.toUpperCase()}`
          : null,
        labelOf(POROSITY_OPTIONS, a?.hairPorosity),
        labelOf(SCALP_OPTIONS, a?.scalpType),
        hairFreq ? `Wash day: ${hairFreq.toLowerCase()}` : null,
      ]),
    },
    {
      group: 'nails',
      label: 'Nails',
      chips: compact([
        labelOf(NAIL_OPTIONS, a?.nailType),
        nailFreq ? `Nail care: ${nailFreq.toLowerCase()}` : null,
      ]),
    },
    {
      group: 'goals',
      label: 'Goals',
      chips: (a?.goals ?? []).map((g) => GOAL_CHIPS[g] ?? g),
    },
  ];
  return groups.map((g) => (g.chips.length ? g : { ...g, chips: [NOT_ANSWERED] }));
}
