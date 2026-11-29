import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { DiscoverSearch } from "./DiscoverSearch";

const mocks = vi.hoisted(() => ({ search: vi.fn(), navigate: vi.fn() }));
vi.mock("@solidjs/router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("../../lib/auth/context", () => ({ useAuth: () => ({ productClient: {} }) }));
vi.mock("../../lib/api/modules/discover.api", () => ({ createDiscoverApi: () => ({ search: mocks.search }) }));
vi.mock("../../lib/discover/track", () => ({ trackDiscoverEvent: vi.fn() }));

afterEach(cleanup);
beforeEach(() => { mocks.search.mockReset(); mocks.navigate.mockReset(); });

describe("DiscoverSearch", () => {
  test("exposes the active option and selects it with Enter", async () => {
    mocks.search.mockResolvedValue({ items: [{ name: "First learner", handle: "first" }, { name: "Second learner", handle: "second" }] });
    render(() => <DiscoverSearch />);
    const input = screen.getByRole("combobox");
    input.focus();
    fireEvent.input(input, { target: { value: "learner" } });
    await screen.findByRole("option", { name: /Second learner/ });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    await flush();
    const first = screen.getByRole("option", { name: /First learner/ });
    expect(first).toHaveAttribute("aria-selected", "true");
    expect(input).toHaveAttribute("aria-activedescendant", first.id);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
  });

  test("ignores an older request that finishes after a newer search", async () => {
    let resolveOld!: (value: { items: { name: string; handle: string }[] }) => void;
    mocks.search.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
    mocks.search.mockResolvedValueOnce({ items: [{ name: "New match", handle: "new" }] });
    render(() => <DiscoverSearch />);
    const input = screen.getByRole("combobox");
    input.focus();
    fireEvent.input(input, { target: { value: "old" } });
    await waitFor(() => expect(mocks.search).toHaveBeenCalledTimes(1));
    fireEvent.input(input, { target: { value: "new" } });
    await screen.findByRole("option", { name: /New match/ });
    resolveOld({ items: [{ name: "Old match", handle: "old" }] });
    await Promise.resolve();
    await flush();
    expect(screen.queryByRole("option", { name: /Old match/ })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: /New match/ })).toBeInTheDocument();
  });
});
