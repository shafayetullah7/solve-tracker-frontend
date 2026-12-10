import { Title } from "@solidjs/meta";
import type { ParentProps } from "solid-js";
import { AppPageContainer } from "../app/AppPageContainer";

export function PublicDiscoverPage(props: ParentProps<{ title: string }>) {
  return (
    <main id="main-content" class="flex flex-1 flex-col bg-canvas">
      <Title>{props.title} — Practice</Title>
      <AppPageContainer layout="wide" class="py-8 sm:py-12">
        {props.children}
      </AppPageContainer>
    </main>
  );
}
