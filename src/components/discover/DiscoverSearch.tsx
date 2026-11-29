import { useNavigate } from "@solidjs/router";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import {
  createDiscoverApi,
  type DiscoverPersonCard,
} from "../../lib/api/modules/discover.api";
import { discoverCopy } from "../../lib/discover/copy";
import { peopleProfilePath } from "../../lib/people/paths";
import { useAuth } from "../../lib/auth/context";
import { trackDiscoverEvent } from "../../lib/discover/track";

const DEBOUNCE_MS = 250;
const LIST_ID = "discover-search-results";

export function DiscoverSearch() {
  const auth = useAuth();
  const api = createDiscoverApi(auth.productClient);
  const navigate = useNavigate();
  const [query, setQuery] = createSignal("");
  const [results, setResults] = createSignal<DiscoverPersonCard[]>([]);
  const [open, setOpen] = createSignal(false);
  const [activeIndex, setActiveIndex] = createSignal(-1);
  const [status, setStatus] = createSignal<"idle" | "loading" | "ready" | "error">("idle");
  const [retry, setRetry] = createSignal(0);
  let generation = 0;
  let focused = false;
  let inputRef: HTMLInputElement | undefined;
  const listVisible = () => open() && status() === "ready" && results().length > 0;
  const optionId = (i: number) => `${LIST_ID}-${i}`;

  function close() {
    setOpen(false);
    setActiveIndex(-1);
  }

  createEffect(
    () => [query(), retry()] as const,
    ([q]) => {
      const version = ++generation;
      const trimmed = q.trim();
      setResults([]);
      setActiveIndex(-1);
      setOpen(false);
      if (trimmed.length < 2) {
        setStatus("idle");
        return;
      }
      setStatus("loading");
      const timer = setTimeout(async () => {
        try {
          const res = await api.search(trimmed);
          if (version !== generation) return;
          setResults(res.items);
          setStatus("ready");
          setOpen(focused);
          trackDiscoverEvent("discover_search", "discover");
        } catch {
          if (version !== generation) return;
          setStatus("error");
        }
      }, DEBOUNCE_MS);
      onCleanup(() => { clearTimeout(timer); generation++; });
    },
  );

  function select(person: DiscoverPersonCard) {
    close();
    setQuery("");
    navigate(peopleProfilePath(person.handle));
  }

  function move(delta: number) {
    if (status() !== "ready" || results().length === 0) return;
    setOpen(true);
    const next = activeIndex() < 0
      ? delta > 0 ? 0 : results().length - 1
      : (activeIndex() + delta + results().length) % results().length;
    setActiveIndex(next);
    queueMicrotask(() => document.getElementById(optionId(next))?.scrollIntoView?.({ block: "nearest" }));
  }

  return (
    <div class="relative min-w-0 w-full max-w-md">
      <label class="sr-only" for="discover-search">
        {discoverCopy("search.placeholder")}
      </label>
      <input
        ref={inputRef}
        id="discover-search"
        type="search"
        role="combobox"
        aria-expanded={listVisible() ? "true" : "false"}
        aria-controls={listVisible() ? LIST_ID : undefined}
        aria-autocomplete="list"
        aria-activedescendant={listVisible() && activeIndex() >= 0 ? optionId(activeIndex()) : undefined}
        class="ui-field w-full"
        placeholder={discoverCopy("search.placeholder")}
        value={query()}
        onInput={(e) => { focused = true; setQuery(e.currentTarget.value); }}
        onFocus={() => { focused = true; if (status() === "ready") setOpen(true); }}
        onBlur={() => { focused = false; close(); }}
        onKeyDown={(e) => {
          if (e.isComposing) return;
          if (e.key === "Escape") {
            if (open() || status() === "loading") {
              e.preventDefault();
              focused = false;
              close();
            }
            return;
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            if (!results().length) return;
            e.preventDefault();
            focused = true;
            move(e.key === "ArrowDown" ? 1 : -1);
          } else if (e.key === "Enter" && listVisible() && activeIndex() >= 0) {
            const person = results()[activeIndex()];
            if (person) { e.preventDefault(); select(person); }
          }
        }}
      />
      <div class="mt-1 text-xs text-muted" role="status">
        {status() === "loading" ? "Searching…" : status() === "ready" ? results().length === 0 ? discoverCopy("empty.noSearchMatch") : `${results().length} results available` : ""}
      </div>
      <Show when={status() === "error"}>
        <p class="mt-1 text-sm text-danger" role="alert">Search unavailable. <button type="button" class="font-medium underline" onClick={() => { inputRef?.focus(); setRetry((v) => v + 1); }}>Try again</button></p>
      </Show>
      <Show when={listVisible()}>
        <ul id={LIST_ID} class="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-panel border border-line bg-surface shadow-md" role="listbox" aria-label="Matching people">
          <For each={results()}>
            {(item, i) => (
              <li
                id={optionId(i())}
                role="option"
                aria-selected={activeIndex() === i() ? "true" : "false"}
                class="discover-search-option min-w-0 cursor-pointer break-words px-3 py-3 hover:bg-surface-muted"
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => select(item)}
              >
                {item.name} · @{item.handle}
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  );
}
