import type { JSX } from "@solidjs/web";

export function PublicCatalogHeader(props: { title: string; description: string; action?: JSX.Element }) {
  return (
    <header class="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div class="min-w-0 space-y-2">
        <h1 class="text-page font-semibold tracking-tight">{props.title}</h1>
        <p class="max-w-xl text-muted">{props.description}</p>
      </div>
      {props.action}
    </header>
  );
}
