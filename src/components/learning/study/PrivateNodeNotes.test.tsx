import { cleanup, render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { ApiClient } from "../../../lib/api/client";
import { PrivateNodeNotes } from "./PrivateNodeNotes";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const nodeId = "11111111-1111-4111-8111-111111111111";

afterEach(cleanup);

describe("PrivateNodeNotes reactive client", () => {
  test("reloads the same step when its API client changes", async () => {
    const firstRequest = vi.fn().mockResolvedValue({ nodeId, revision: "1", body: "First account", updatedAt: null });
    const secondRequest = vi.fn().mockResolvedValue({ nodeId, revision: "1", body: "Second account", updatedAt: null });
    const [client, setClient] = createSignal({ request: firstRequest } as unknown as ApiClient);

    render(() => <PrivateNodeNotes guideId={guideId} nodeId={nodeId} client={client()} />);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "My private notes for this step" })).toHaveValue("First account"));

    setClient({ request: secondRequest } as unknown as ApiClient);
    await waitFor(() => expect(screen.getByRole("textbox", { name: "My private notes for this step" })).toHaveValue("Second account"));
    expect(secondRequest).toHaveBeenCalledTimes(1);
  });
});
