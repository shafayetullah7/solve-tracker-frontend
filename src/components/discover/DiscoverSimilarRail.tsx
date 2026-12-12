import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { useAuth } from "../../lib/auth/context";
import {
  createDiscoverApi,
  type DiscoverPersonCard as DiscoverPersonCardType,
} from "../../lib/api/modules/discover.api";
import { discoverCopy } from "../../lib/discover/copy";
import { DiscoverPersonCard } from "./DiscoverPersonCard";

export function DiscoverSimilarRail(props: { handle: string }) {
  const auth = useAuth();
  const api = createDiscoverApi(auth.productClient);
  const [items, setItems] = createSignal<DiscoverPersonCardType[]>([]);

  createEffect(
    () => [props.handle, auth.status()] as const,
    ([handle, status]) => {
      setItems([]);
      if (status !== "authenticated") return;
      let active = true;
      onCleanup(() => { active = false; });
      void api.similar(handle).then(
        (res) => { if (active) setItems(res.items); },
        () => { if (active) setItems([]); },
      );
    },
  );

  return (
    <Show when={items().length > 0}>
      <section aria-labelledby="similar-rail">
        <h2 id="similar-rail" class="mb-3 text-section font-semibold text-ink">
          {discoverCopy("rail.similar")}
        </h2>
        <div class="flex gap-3 overflow-x-auto pb-2 snap-x">
          <For each={items()}>{(person) => <DiscoverPersonCard person={person} />}</For>
        </div>
      </section>
    </Show>
  );
}