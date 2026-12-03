import { describe, expect, test, vi } from "vitest";
import {
  CONTINUE_LEARNING_LIMIT,
  loadDashboardContinueLearning,
} from "./load-dashboard-continue-learning";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const nodeId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const guide = {
  id: guideId,
  title: "DSA path",
  description: "",
  structureRevision: "1",
  metadataRevision: "1",
  archivedAt: null,
  deletedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  summary: {
    progress: { completedRequired: 0, totalRequired: 1, percent: 0 },
    resumeNodeId: nodeId,
    nextTitle: "Step 1",
    lastActivityAt: "2026-01-02T00:00:00.000Z",
  },
};

function apiWithList(list: ReturnType<typeof vi.fn>) {
  return {
    list,
    enrollment: vi.fn(() => { throw new Error("dashboard must not fetch enrollment"); }),
    tree: vi.fn(() => { throw new Error("dashboard must not fetch tree"); }),
  } as unknown as Parameters<typeof loadDashboardContinueLearning>[0];
}

describe("loadDashboardContinueLearning", () => {
  test("loads recent guides in one request, preserving summary progress and resume", async () => {
    const list = vi.fn().mockResolvedValue({
      items: [guide], meta: { page: 1, pageSize: CONTINUE_LEARNING_LIMIT, total: 1 },
    });
    const api = apiWithList(list);
    const result = await loadDashboardContinueLearning(api);
    expect(list).toHaveBeenCalledExactlyOnceWith(
      { page: 1, pageSize: CONTINUE_LEARNING_LIMIT, status: "active" },
      undefined,
    );
    expect(api.enrollment).not.toHaveBeenCalled();
    expect(api.tree).not.toHaveBeenCalled();
    expect(result).toHaveLength(1);
    expect(result[0].guide).toEqual(guide);
    expect(result[0].resumeNodeId).toBe(nodeId);
    expect(result[0].progress).toEqual(guide.summary.progress);
    expect(result[0].resumeHref).toBe(`/app/learning/${guideId}/study/${nodeId}`);
    expect(result[0].resumeLabel).toBe("Continue");
  });

  test("handles empty list with only one request", async () => {
    const list = vi.fn().mockResolvedValue({
      items: [], meta: { page: 1, pageSize: CONTINUE_LEARNING_LIMIT, total: 0 },
    });
    expect(await loadDashboardContinueLearning(apiWithList(list))).toEqual([]);
    expect(list).toHaveBeenCalledOnce();
  });

  test("propagates list failure so the dashboard can render retry", async () => {
    const list = vi.fn().mockRejectedValue(new Error("list down"));
    await expect(loadDashboardContinueLearning(apiWithList(list))).rejects.toThrow("list down");
  });

  test("falls back to guide overview when there is no resumable step", async () => {
    const list = vi.fn().mockResolvedValue({
      items: [{ ...guide, summary: {
        progress: { completedRequired: 0, totalRequired: 0, percent: null },
        resumeNodeId: null, nextTitle: null, lastActivityAt: null,
      }}],
      meta: { page: 1, pageSize: CONTINUE_LEARNING_LIMIT, total: 1 },
    });
    const result = await loadDashboardContinueLearning(apiWithList(list));
    expect(result[0].resumeNodeId).toBeNull();
    expect(result[0].progress.percent).toBeNull();
    expect(result[0].resumeHref).toBe(`/app/learning/${guideId}`);
    expect(result[0].resumeLabel).toBe("Open guide");
  });

  test("forwards caller abort signal to the single guide-list request", async () => {
    const list = vi.fn().mockResolvedValue({
      items: [], meta: { page: 1, pageSize: CONTINUE_LEARNING_LIMIT, total: 0 },
    });
    const signal = new AbortController().signal;
    await loadDashboardContinueLearning(apiWithList(list), signal);
    expect(list).toHaveBeenCalledWith(expect.anything(), signal);
  });
});
