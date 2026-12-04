import { Show } from "solid-js";

export function LandingSectionHeader(props: {
  id: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <header class="max-w-2xl space-y-2">
      <h2 id={props.id} class="scroll-mt-32 text-2xl font-semibold leading-tight tracking-tight text-ink sm:scroll-mt-20 sm:text-[1.75rem]">
        {props.title}
      </h2>
      <Show when={props.subtitle}>
        <p class="text-label leading-relaxed text-muted sm:text-body">{props.subtitle}</p>
      </Show>
    </header>
  );
}