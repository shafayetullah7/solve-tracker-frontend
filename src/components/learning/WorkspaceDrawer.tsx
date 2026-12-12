import { createSignal, onSettled, type ParentProps } from "solid-js";
import { Portal } from "@solidjs/web";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Tracks whether the workspace content area (`.workspace-main`, the element
 * the layout's container queries measure) is narrower than `threshold`
 * pixels. That area is a scroll container and a CSS container, so a fixed
 * panel inside it would scroll with the page; components portal their side
 * panels out with WorkspaceDrawer while it is narrow.
 */
export function createCompactWidth(threshold: number) {
  const [compact, setCompact] = createSignal(false);
  onSettled(() => {
    const target = document.querySelector<HTMLElement>(".workspace-main");
    if (!target || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < threshold));
    observer.observe(target);
    return () => observer.disconnect();
  });
  return compact;
}

export type WorkspaceDrawerProps = ParentProps<{
  id: string;
  label: string;
  /** Classes for the panel, e.g. the desktop column's class for shared styling. */
  class?: string;
  onClose: () => void;
  /** Element id to focus after the panel closes. */
  returnFocusId?: string;
}>;

/**
 * A right-side panel over a dimmed backdrop. While open, Escape and the
 * backdrop close it, Tab stays inside it, and the page behind does not
 * scroll. Mount it only while open. Give the close button the
 * `workspace-side-panel-close` class so it receives focus first.
 */
export function WorkspaceDrawer(props: WorkspaceDrawerProps) {
  let panel: HTMLElement | undefined;

  const close = () => {
    const returnId = props.returnFocusId;
    props.onClose();
    if (returnId) queueMicrotask(() => document.getElementById(returnId)?.focus({ preventScroll: true }));
  };

  onSettled(() => {
    const scroller = document.querySelector<HTMLElement>(".workspace-main");
    const previousOverflow = scroller?.style.overflowY ?? "";
    if (scroller) scroller.style.overflowY = "hidden";
    queueMicrotask(() => {
      const target = panel?.querySelector<HTMLElement>(".workspace-side-panel-close") ?? panel?.querySelector<HTMLElement>(FOCUSABLE);
      target?.focus();
    });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (scroller) scroller.style.overflowY = previousOverflow;
    };
  });

  return (
    <Portal>
      <div class="workspace-side-panel-backdrop" aria-hidden="true" onClick={close} />
      <aside
        ref={(el) => { panel = el; }}
        id={props.id}
        class={["workspace-side-panel", props.class]}
        role="dialog"
        aria-modal="true"
        aria-label={props.label}
      >
        {props.children}
      </aside>
    </Portal>
  );
}
