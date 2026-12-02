import { createMemo, For, Match, Show, Switch } from "solid-js";
import { parseMathSubset, type MathNode } from "../../../lib/learning/math-subset";

export type MathPayload = {
  mode: "inline" | "display";
  source: string;
  caption?: string;
};

type ScriptNode = Extract<MathNode, { kind: "scripts" }>;
type TokenNode = Extract<MathNode, { kind: "token" }>;

function renderScripts(node: ScriptNode) {
  if (node.sub && node.sup) return <msubsup><MathTree node={node.base} /><MathTree node={node.sub} /><MathTree node={node.sup} /></msubsup>;
  if (node.sub) return <msub><MathTree node={node.base} /><MathTree node={node.sub} /></msub>;
  if (node.sup) return <msup><MathTree node={node.base} /><MathTree node={node.sup} /></msup>;
  return <mrow><MathTree node={node.base} /></mrow>;
}

function renderToken(token: TokenNode) {
  if (token.role === "mn") return <mn>{token.value}</mn>;
  if (token.role === "mo") return <mo>{token.value}</mo>;
  return <mi>{token.value}</mi>;
}

function MathTree(props: { node: MathNode }) {
  return (
    <Switch>
      <Match when={props.node.kind === "row"}>
        <mrow><For each={(props.node as Extract<MathNode, { kind: "row" }>).children}>{(child) => <MathTree node={child} />}</For></mrow>
      </Match>
      <Match when={props.node.kind === "fraction"}>
        <mfrac>
          <MathTree node={(props.node as Extract<MathNode, { kind: "fraction" }>).numerator} />
          <MathTree node={(props.node as Extract<MathNode, { kind: "fraction" }>).denominator} />
        </mfrac>
      </Match>
      <Match when={props.node.kind === "root"}>
        <msqrt><MathTree node={(props.node as Extract<MathNode, { kind: "root" }>).child} /></msqrt>
      </Match>
      <Match when={props.node.kind === "scripts"}>
        {renderScripts(props.node as ScriptNode)}
      </Match>
      <Match when={props.node.kind === "token"}>
        {renderToken(props.node as TokenNode)}
      </Match>
    </Switch>
  );
}

/**
 * Source-only, fail-closed MathML preview for a controlled TeX subset.
 * No unsafe HTML, remote resources, macros, or runtime code evaluation.
 * Not yet connected to persistent guide blocks.
 */
export function MathPreview(props: { payload: MathPayload }) {
  const tree = createMemo(() => parseMathSubset(props.payload.source));
  const label = () => props.payload.caption?.trim() || "Equation";
  return (
    <figure class={props.payload.mode === "display" ? "min-w-0 space-y-2 overflow-x-auto rounded-panel border border-line bg-surface-raised p-4" : "inline-block min-w-0 max-w-full overflow-x-auto align-middle"}>
      <Show when={tree()} fallback={
        <div role="img" aria-label={label() + " (TeX source, unsupported notation)"} class="space-y-1">
          <span class="block text-xs text-muted">Equation source — preview unavailable</span>
          <code class="block whitespace-pre-wrap break-all font-mono text-sm text-ink">{props.payload.source}</code>
        </div>
      }>
        {(parsed) => (
          <math display={props.payload.mode === "display" ? "block" : "inline"} aria-label={label()}>
            <MathTree node={parsed()} />
          </math>
        )}
      </Show>
      <Show when={props.payload.caption?.trim()}>
        <figcaption class="text-xs text-muted">{props.payload.caption}</figcaption>
      </Show>
    </figure>
  );
}
