import { LearningOutlineBody } from "./LearningOutlineBody";

export function LearningOutlineSnapshot(props: {
  title: string;
  topic: string;
  author: { name: string; handle: string };
  goal: string;
  milestones: string[];
  resources: string[];
}) {
  return (
    <article class="max-w-3xl space-y-5 rounded-panel border border-line bg-surface p-5 sm:p-6">
      <header class="space-y-2 border-b border-line pb-4">
        <h2 class="wrap-anywhere text-section font-semibold">{props.title}</h2>
        <p class="wrap-anywhere text-sm text-muted">By {props.author.name} (@{props.author.handle}) · {props.topic}</p>
      </header>
      <LearningOutlineBody goal={props.goal} milestones={props.milestones} resources={props.resources} />
    </article>
  );
}
