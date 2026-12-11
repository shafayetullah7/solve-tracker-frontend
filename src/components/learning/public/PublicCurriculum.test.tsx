import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { PublicCurriculumNode } from "../../../lib/api/modules/public-learning.api";
import { PublicCurriculum } from "./PublicCurriculum";

afterEach(cleanup);

const curriculum: PublicCurriculumNode[] = [
  { id: "a", parentId: null, title: "Graphs", hasContent: true },
  { id: "b", parentId: "a", title: "BFS", hasContent: true },
  { id: "c", parentId: "a", title: "DFS", hasContent: true },
  { id: "d", parentId: null, title: "Wrap-up", hasContent: true },
];

describe("PublicCurriculum", () => {
  test("lists lessons, introductions and marks the current lesson", () => {
    const onNavigate = vi.fn();
    const view = render(() => (
      <PublicCurriculum curriculum={curriculum} selected="c" lessonHref={(id) => `/lesson/${id}`} onNavigate={onNavigate} />
    ));
    expect(view.getByRole("navigation", { name: "Guide contents" })).toBeInTheDocument();
    expect(view.getByRole("link", { name: "Introduction" })).toHaveAttribute("href", "/lesson/a");
    const current = view.getByRole("link", { name: "DFS" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(view.getByRole("link", { name: "BFS" })).not.toHaveAttribute("aria-current");
    expect(view.getByText("Graphs").closest("details")).toHaveAttribute("open");

    fireEvent.click(view.getByRole("link", { name: "Wrap-up" }));
    expect(onNavigate).toHaveBeenCalledOnce();
  });
});
