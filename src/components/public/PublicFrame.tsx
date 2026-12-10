import type { ParentProps } from "solid-js";

export function PublicFrame(props: ParentProps<{ class?: string }>) {
  return (
    <div class={["mx-auto w-full min-w-0 max-w-[75rem] px-4 sm:px-6 lg:px-8 xl:px-10", props.class]}>
      {props.children}
    </div>
  );
}
