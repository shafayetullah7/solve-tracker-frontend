import { cleanup, fireEvent, render, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mock = vi.hoisted(() => ({ getProfile: vi.fn(), patchProfile: vi.fn() }));

vi.mock("../../lib/auth/context", () => ({
  useAuth: () => ({ status: () => "authenticated", productClient: {} }),
}));
vi.mock("../../lib/api/modules/profile.api", () => ({
  createProfileApi: () => ({ getProfile: mock.getProfile, patchProfile: mock.patchProfile }),
}));
vi.mock("../../lib/discover/track", () => ({ trackDiscoverEvent: vi.fn() }));

import { DiscoverOnboardingSheet } from "./DiscoverOnboardingSheet";

beforeEach(() => {
  localStorage.clear();
  mock.getProfile.mockReset();
  mock.patchProfile.mockReset().mockResolvedValue({});
});
afterEach(cleanup);

describe("DiscoverOnboardingSheet", () => {
  test("starts from the user's saved visibility and goal, with readable labels", async () => {
    mock.getProfile.mockResolvedValue({ practiceVisibility: "summary", practiceGoal: "contests" });
    const view = render(() => <DiscoverOnboardingSheet onDismiss={() => {}} />);

    await waitFor(() => expect(view.getByRole("dialog")).toBeInTheDocument());
    expect(view.getByRole("radio", { name: /Practice summary/ })).toBeChecked();
    expect(view.getByRole("radio", { name: /Only me/ })).not.toBeChecked();
    expect(view.getByRole("radio", { name: /Summary \+ topics/ })).not.toBeChecked();
    expect(view.getByRole("radio", { name: "Contests" })).toBeChecked();
    expect(view.queryByText("topics")).not.toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Start exploring" }));
    await waitFor(() =>
      expect(mock.patchProfile).toHaveBeenCalledWith({ practiceVisibility: "summary", practiceGoal: "contests" }),
    );
  });

  test("never pre-selects sharing when the profile can't be read", async () => {
    mock.getProfile.mockRejectedValue(new Error("Offline"));
    const view = render(() => <DiscoverOnboardingSheet onDismiss={() => {}} />);

    await waitFor(() => expect(view.getByRole("dialog")).toBeInTheDocument());
    expect(view.getByRole("radio", { name: /Only me/ })).toBeChecked();
  });

  test("stays closed once dismissed", async () => {
    localStorage.setItem("discover.onboarding.v1", "1");
    const view = render(() => <DiscoverOnboardingSheet onDismiss={() => {}} />);
    await Promise.resolve();
    expect(view.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mock.getProfile).not.toHaveBeenCalled();
  });
});
