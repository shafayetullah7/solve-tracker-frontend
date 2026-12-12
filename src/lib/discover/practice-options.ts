import type { ProfileResponse } from "../api/modules/profile.api";

export type PracticeVisibility = ProfileResponse["practiceVisibility"];
export type PracticeGoal = ProfileResponse["practiceGoal"];

/** Practice visibility choices, least shared first. */
export const PRACTICE_VISIBILITY_OPTIONS: {
  value: PracticeVisibility;
  titleKey: "visibility.optionPrivateTitle" | "visibility.optionSummaryTitle" | "visibility.optionTopicsTitle";
  hintKey:
    | "visibility.optionPrivateHint"
    | "visibility.optionSummaryHint"
    | "visibility.optionTopicsHint";
}[] = [
  {
    value: "private",
    titleKey: "visibility.optionPrivateTitle",
    hintKey: "visibility.optionPrivateHint",
  },
  {
    value: "summary",
    titleKey: "visibility.optionSummaryTitle",
    hintKey: "visibility.optionSummaryHint",
  },
  {
    value: "topics",
    titleKey: "visibility.optionTopicsTitle",
    hintKey: "visibility.optionTopicsHint",
  },
];

export const PRACTICE_GOAL_OPTIONS: { value: NonNullable<PracticeGoal>; label: string }[] = [
  { value: "interview", label: "Interview prep" },
  { value: "contests", label: "Contests" },
  { value: "fundamentals", label: "Fundamentals" },
  { value: "coaching", label: "Coaching" },
];
