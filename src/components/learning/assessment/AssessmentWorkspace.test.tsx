import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ApiClient } from "../../../lib/api/client";
import type { AttemptResponse } from "../../../lib/api/modules/learning-assessments.api";
import { AssessmentWorkspace } from "./AssessmentWorkspace";

const mocks = vi.hoisted(() => ({ startAttempt: vi.fn(), saveAnswer: vi.fn(), submitAttempt: vi.fn() }));
vi.mock("../../../lib/api/modules/learning-assessments.api", () => ({
  createLearningAssessmentsApi: () => mocks,
}));
vi.mock("@solidjs/router", () => ({ useBeforeLeave: vi.fn() }));

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const assessmentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const row: AttemptResponse = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  assessmentId,
  revisionId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  status: "in_progress",
  startedAt: "2026-11-01T00:00:00Z",
  submittedAt: null,
  finalizedAt: null,
  earnedPoints: null,
  possiblePoints: null,
  scoreBasisPoints: null,
  passingBasisPoints: 7000,
  passed: null,
  questions: [
    { id: "11111111-1111-4111-8111-111111111111", position: 0, kind: "numerical", prompt: { stem: "Enter the voltage", unit: "V" }, points: 1 },
    { id: "22222222-2222-4222-8222-222222222222", position: 1, kind: "true_false", prompt: { stem: "Is this a microcontroller?" }, points: 1 },
  ],
  answers: [],
};

function mount() {
  return render(() => <AssessmentWorkspace guideId={guideId} assessmentId={assessmentId} client={{} as ApiClient} />);
}

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.startAttempt.mockResolvedValue(row);
  mocks.saveAnswer.mockResolvedValue({ ...row, answers: [{ questionId: row.questions[0]!.id, response: { valueScaled: 125 } }] });
});

describe("AssessmentWorkspace", () => {
  test("saves a decimal in scaled form before navigating", async () => {
    mount();
    const field = await screen.findByRole("textbox", { name: /Your answer/ });
    fireEvent.input(field, { target: { value: "1.25" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: /Save & next/ }));
    await waitFor(() => expect(mocks.saveAnswer).toHaveBeenCalledWith(guideId, assessmentId, row.id, expect.objectContaining({ questionId: row.questions[0]!.id, response: { valueScaled: 125 } })));
    await screen.findByRole("heading", { name: "Is this a microcontroller?" });
    fireEvent.click(screen.getByRole("button", { name: /Previous/ }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: /Your answer/ })).toHaveValue("1.25"));
  });

  test("retains a local answer when saving fails", async () => {
    mocks.saveAnswer.mockRejectedValueOnce(new Error("Network unavailable"));
    mount();
    const field = await screen.findByRole("textbox", { name: /Your answer/ });
    fireEvent.input(field, { target: { value: "1.25" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: /Save & next/ }));
    await screen.findByText("Network unavailable");
    expect(screen.getByRole("textbox", { name: /Your answer/ })).toHaveValue("1.25");
    expect(screen.getByRole("heading", { name: "Enter the voltage" })).toBeInTheDocument();
  });

  test("reviews submitted answers without inventing grading feedback", async () => {
    mocks.startAttempt.mockResolvedValueOnce({
      ...row, status: "finalized", scoreBasisPoints: 5000, earnedPoints: 1, possiblePoints: 2, passed: false,
      answers: [{ questionId: row.questions[0]!.id, response: { valueScaled: 125 } }],
    });
    mount();
    await screen.findByRole("heading", { name: "50%" });
    fireEvent.click(screen.getByRole("button", { name: "Review your answers" }));
    await flush();
    expect(screen.getByText("1.25")).toBeInTheDocument();
    expect(screen.getByText("Unanswered")).toBeInTheDocument();
    expect(screen.getByText(/does not include question-level grading/)).toBeInTheDocument();
  });
});
