import type { ParentProps } from "solid-js";
import { IconAction } from "../ui/IconAction";

export type ProfileIconActionProps = ParentProps<{
  label: string;
  onClick?: (event: MouseEvent) => void;
  class?: string;
}>;

export function ProfileIconAction(props: ProfileIconActionProps) {
  return (
    <IconAction label={props.label} class={props.class} onClick={(event) => props.onClick?.(event)}>
      {props.children}
    </IconAction>
  );
}
