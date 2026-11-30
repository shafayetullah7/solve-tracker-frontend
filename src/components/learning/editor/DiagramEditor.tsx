import { For, Show } from "solid-js";
import { DiagramPreview, type DiagramPayload } from "../blocks/DiagramPreview";
import { arrangeDiagram } from "../../../lib/learning/diagram-layout";

type DiagramNode = DiagramPayload["nodes"][number];
type DiagramEdge = DiagramPayload["edges"][number];

function coordinate(value: string, min: number, max: number) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : min;
}

/** Typed graph editor; IDs remain stable when nodes move or change labels. */
export function DiagramEditor(props: {
  value: DiagramPayload;
  onChange: (value: DiagramPayload) => void;
}) {
  const updateNode = (index: number, patch: Partial<DiagramNode>) =>
    props.onChange({ ...props.value,
      nodes: props.value.nodes.map((node, i) => i === index ? { ...node, ...patch } : node),
    });
  const updateEdge = (index: number, patch: Partial<DiagramEdge>) =>
    props.onChange({ ...props.value,
      edges: props.value.edges.map((edge, i) => i === index ? { ...edge, ...patch } : edge),
    });
  const addNode = () => {
    if (props.value.nodes.length >= 40) return;
    const ids = new Set(props.value.nodes.map((node) => node.id));
    let counter = 1;
    while (ids.has("node" + counter)) counter++;
    props.onChange({ ...props.value, nodes: [...props.value.nodes, {
      id: "node" + counter,
      label: "New step",
      shape: "box",
      x: 200 + (props.value.nodes.length % 4) * 180,
      y: 150 + (Math.floor(props.value.nodes.length / 4) % 4) * 180,
    }] });
  };
  const removeNode = (id: string) => {
    if (props.value.nodes.length <= 1) return;
    props.onChange({
      ...props.value,
      nodes: props.value.nodes.filter((node) => node.id !== id),
      edges: props.value.edges.filter((edge) => edge.from !== id && edge.to !== id),
    });
  };
  const addEdge = () => {
    if (props.value.nodes.length < 2 || props.value.edges.length >= 80) return;
    // Prefer an unused directed pair; do not silently add duplicate connectors.
    const existing = new Set(props.value.edges.map((edge) => edge.from + "\\0" + edge.to));
    const pair = props.value.nodes.flatMap((from) =>
      props.value.nodes.filter((to) => to.id !== from.id)
        .map((to) => ({ from: from.id, to: to.id }))
    ).find((edge) => !existing.has(edge.from + "\\0" + edge.to));
    if (!pair) return;
    props.onChange({ ...props.value, edges: [...props.value.edges, pair] });
  };
  return <div class="space-y-4">
    <label class="block space-y-1 text-sm">
      <span class="text-muted">Diagram title</span>
      <input class="ui-field w-full" aria-label="Diagram title" maxlength={160}
        value={props.value.title}
        onInput={(event) => props.onChange({ ...props.value, title: event.currentTarget.value })} />
    </label>
    <div class="flex items-center justify-between gap-3">
      <h3 class="text-sm font-semibold">Nodes</h3>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="ui-button" data-variant="secondary" onClick={() => props.onChange(arrangeDiagram(props.value))}>Auto arrange</button>
        <button type="button" class="ui-button" data-variant="secondary" disabled={props.value.nodes.length >= 40} onClick={addNode}>Add node</button>
      </div>
    </div>
    <For each={props.value.nodes}>{(node, index) => <div class="space-y-2 rounded-control border border-line p-3">
      <p class="text-xs text-muted">Node ID: {node.id}</p>
      <input class="ui-field w-full" aria-label={`Node label ${index() + 1}`} maxlength={80}
        value={node.label} onInput={(event) => updateNode(index(), { label: event.currentTarget.value })} />
      <div class="grid grid-cols-3 gap-2">
        <select class="ui-field" aria-label={`Node shape ${index() + 1}`} value={node.shape}
          onChange={(event) => updateNode(index(), { shape: event.currentTarget.value as DiagramNode["shape"] })}>
          <option value="box">Process</option><option value="decision">Decision</option><option value="terminal">Start / End</option>
        </select>
        <input class="ui-field" type="number" min="60" max="940" aria-label={`Node X ${index() + 1}`}
          value={node.x} onChange={(event) => updateNode(index(), { x: coordinate(event.currentTarget.value, 60, 940) })} />
        <input class="ui-field" type="number" min="45" max="955" aria-label={`Node Y ${index() + 1}`}
          value={node.y} onChange={(event) => updateNode(index(), { y: coordinate(event.currentTarget.value, 45, 955) })} />
      </div>
      <button type="button" class="ui-button" data-variant="ghost" disabled={props.value.nodes.length <= 1}
        onClick={() => removeNode(node.id)}>Remove node</button>
    </div>}</For>
    <div class="flex items-center justify-between gap-3">
      <h3 class="text-sm font-semibold">Connections</h3>
      <button type="button" class="ui-button" data-variant="secondary"
        disabled={props.value.nodes.length < 2 || props.value.edges.length >= 80 ||
          props.value.edges.length >= props.value.nodes.length * (props.value.nodes.length - 1)} onClick={addEdge}>Add connection</button>
    </div>
    <For each={props.value.edges}>{(edge, index) => <div class="grid grid-cols-1 gap-2 rounded-control border border-line p-3 sm:grid-cols-2">
      <select class="ui-field" aria-label={`Connection from ${index() + 1}`} value={edge.from}
        onChange={(event) => {
          const from = event.currentTarget.value;
          updateEdge(index(), { from, to: from === edge.to ? props.value.nodes.find((n) => n.id !== from)!.id : edge.to });
        }}>
        <For each={props.value.nodes}>{(node) => <option value={node.id}>{node.label} ({node.id})</option>}</For>
      </select>
      <select class="ui-field" aria-label={`Connection to ${index() + 1}`} value={edge.to}
        onChange={(event) => updateEdge(index(), { to: event.currentTarget.value })}>
        <For each={props.value.nodes.filter((node) => node.id !== edge.from)}>{(node) => <option value={node.id}>{node.label} ({node.id})</option>}</For>
      </select>
      <input class="ui-field" aria-label={`Connection label ${index() + 1}`} maxlength={48}
        value={edge.label ?? ""} placeholder="Connection label (optional)"
        onInput={(event) => updateEdge(index(), { label: event.currentTarget.value || undefined })} />
      <button type="button" class="ui-button" data-variant="ghost"
        onClick={() => props.onChange({ ...props.value, edges: props.value.edges.filter((_, i) => i !== index()) })}>Remove connection</button>
    </div>}</For>
    <Show when={props.value.nodes.every((node) => node.label.trim()) && props.value.title.trim()}>
      <DiagramPreview payload={props.value} />
    </Show>
  </div>;
}
