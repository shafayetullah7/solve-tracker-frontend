import { createContext, useContext } from "solid-js";
import type { PublicGuide } from "../../../lib/api/modules/public-learning.api";

export type PublicGuideContextValue = {
  guide: () => PublicGuide;
  /** True when the signed-in viewer wrote this guide. */
  isAuthor: () => boolean;
  /** Shows the selected lesson in the curriculum (desktop sidebar and mobile drawer). */
  setSelected: (lessonId: string | undefined) => void;
};

export const PublicGuideContext = createContext<PublicGuideContextValue>();

export function usePublicGuide(): PublicGuideContextValue {
  const value = useContext(PublicGuideContext);
  if (!value) throw new Error("usePublicGuide must be used inside a public guide page.");
  return value;
}
