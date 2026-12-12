import { createEffect, createSignal, For, Show } from "solid-js";
import { discoverCopy } from "../../lib/discover/copy";
import { createProfileApi } from "../../lib/api/modules/profile.api";
import { useAuth } from "../../lib/auth/context";
import { Button } from "../ui/Button";
import { trackDiscoverEvent } from "../../lib/discover/track";
import {
  PRACTICE_GOAL_OPTIONS,
  PRACTICE_VISIBILITY_OPTIONS,
  type PracticeGoal,
  type PracticeVisibility,
} from "../../lib/discover/practice-options";

const STORAGE_KEY = "discover.onboarding.v1";

export type DiscoverOnboardingSheetProps = {
  onDismiss: () => void;
};

export function DiscoverOnboardingSheet(props: DiscoverOnboardingSheetProps) {
  const auth = useAuth();
  const profileApi = createProfileApi(auth.productClient);
  const [open, setOpen] = createSignal(false);
  const [goal, setGoal] = createSignal<PracticeGoal>(null);
  // Starts from what the user already chose; never shares more by default.
  const [visibility, setVisibility] = createSignal<PracticeVisibility>("private");
  const [pending, setPending] = createSignal(false);

  let opened = false;
  createEffect(
    () => auth.status(),
    (status) => {
      if (opened || status !== "authenticated") return;
      if (typeof localStorage === "undefined") return;
      if (localStorage.getItem(STORAGE_KEY)) return;
      opened = true;
      void profileApi.getProfile().then(
        (profile) => {
          setVisibility(profile.practiceVisibility);
          setGoal(profile.practiceGoal);
        },
        () => undefined,
      ).finally(() => setOpen(true));
    },
  );

  async function skip() {
    localStorage.setItem(STORAGE_KEY, "1");
    trackDiscoverEvent("discover_onboarding_skip", "discover");
    setOpen(false);
    props.onDismiss();
  }

  async function start() {
    if (pending()) return;
    setPending(true);
    try {
      await profileApi.patchProfile({
        practiceVisibility: visibility(),
        practiceGoal: goal(),
      });
      localStorage.setItem(STORAGE_KEY, "1");
      trackDiscoverEvent("discover_onboarding_start", "discover");
      setOpen(false);
      props.onDismiss();
    } finally {
      setPending(false);
    }
  }

  return (
    <Show when={open()}>
      <div
        class="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center"
        role="dialog"
        aria-modal="true"
        aria-labelledby="discover-onboarding-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") void skip();
        }}
      >
        <div class="w-full max-w-md rounded-card border border-line bg-surface p-6 shadow-lg">
          <h2 id="discover-onboarding-title" class="mb-4 text-section font-semibold text-ink">
            {discoverCopy("onboarding.title")}
          </h2>
          <ol class="mb-4 flex flex-col gap-3 text-body text-ink">
            <li>1. {discoverCopy("onboarding.step1")}</li>
            <li>
              2. {discoverCopy("onboarding.step2Goal")}
              <div class="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Practice goal">
                <For each={PRACTICE_GOAL_OPTIONS}>
                  {(option) => (
                    <label class={[
                      "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-control border px-3 py-2 text-label transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand",
                      goal() === option.value
                        ? "border-brand bg-brand-soft text-brand"
                        : "border-line-soft bg-surface hover:border-brand",
                    ]}>
                      <input type="radio" name="onboarding-goal" value={option.value}
                        class="accent-brand" checked={goal() === option.value}
                        onChange={() => setGoal(option.value)} />
                      {option.label}
                    </label>
                  )}
                </For>
              </div>
            </li>
            <li>
              3. {discoverCopy("onboarding.step3Share")}
              <div class="mt-2 flex flex-col gap-2" role="radiogroup" aria-label="Practice visibility">
                <For each={PRACTICE_VISIBILITY_OPTIONS}>
                  {(option) => (
                    <label class="flex min-h-11 cursor-pointer gap-3 rounded-control border border-line px-3 py-2 has-checked:border-brand has-checked:bg-brand-soft/40">
                      <input
                        type="radio"
                        name="onboarding-visibility"
                        value={option.value}
                        class="mt-1 accent-brand"
                        checked={visibility() === option.value}
                        onChange={() => setVisibility(option.value)}
                      />
                      <span class="min-w-0">
                        <span class="block text-label text-ink">{discoverCopy(option.titleKey)}</span>
                        <span class="block text-sm text-muted">{discoverCopy(option.hintKey)}</span>
                      </span>
                    </label>
                  )}
                </For>
              </div>
            </li>
          </ol>
          <div class="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => void skip()}>
              {discoverCopy("onboarding.skip")}
            </Button>
            <Button type="button" disabled={pending()} onClick={() => void start()}>
              {discoverCopy("onboarding.start")}
            </Button>
          </div>
        </div>
      </div>
    </Show>
  );
}