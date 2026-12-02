import { cleanup, fireEvent, render, screen, within } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { AuthContextValue } from "../../lib/auth/context";
import { AuthContextOverride } from "../../lib/auth/context";
import { AppShell } from "./AppShell";
import { ThemeProvider } from "../../lib/theme/appearance";

const navigate = vi.fn();
const logout = vi.fn();

const [pathname, setPathname] = createSignal("/app/problems");

vi.mock("@solidjs/router", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@solidjs/router")>();
  return {
    ...actual,
    useNavigate: () => navigate,
    useLocation: () => ({
      get pathname() {
        return pathname();
      },
      search: "",
      hash: "",
      state: {},
      query: {},
      key: "",
    }),
  };
});

const user = { id: "u1", name: "Test", email: "t@example.test", handle: "test_user" };

function authValue(): AuthContextValue {
  return {
    status: () => "authenticated",
    user: () => user,
    account: () => undefined,
    productClient: { request: vi.fn() } as AuthContextValue["productClient"],
    authApi: {} as AuthContextValue["authApi"],
    coordinator: {} as AuthContextValue["coordinator"],
    supportsAutoRecovery: true,
    establishSession: vi.fn(),
    clearSession: vi.fn(),
    retryBootstrap: async () => {},
    reloadSession: async () => {},
    login: vi.fn(),
    logout,
    revocationUnconfirmed: () => false,
    retryLogout: vi.fn(),
    notifyPeersLoggedOut: vi.fn(),
  };
}

function renderShell() {
  return render(() => (
    <ThemeProvider>
    <AuthContextOverride value={authValue()}>
      <AppShell>
        <p>Outlet content</p>
      </AppShell>
    </AuthContextOverride>
    </ThemeProvider>
  ));
}

afterEach(cleanup);

beforeEach(() => {
  localStorage.removeItem("practice.workspace.sidebar");
  localStorage.removeItem("practice.workspace.appearance");
  setPathname("/app/problems");
  navigate.mockReset();
  logout.mockReset();
  logout.mockResolvedValue(undefined);
});

describe("AppShell", () => {
  test("exposes skip target main and outlet", () => {
    const view = renderShell();
    const main = view.container.querySelector("#main-content");
    expect(main).toBeTruthy();
    fireEvent.click(view.getByRole("link", { name: "Skip to main content" }));
    expect(main).toHaveFocus();
    expect(view.getByText("Outlet content")).toBeInTheDocument();
  });

  test("marks Problems as current on /app/problems", () => {
    setPathname("/app/problems");
    renderShell();
    const problems = screen.getByRole("link", { name: "Problems" });
    expect(problems).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  test("highlights Problems and marks Add problem current on /app/problems/new", () => {
    setPathname("/app/problems/new");
    renderShell();
    const problems = screen.getByRole("link", { name: "Problems" });
    expect(problems).not.toHaveAttribute("aria-current");
    expect(problems.className).toContain("bg-brand-soft");
    const add = screen.getAllByRole("link", { name: /^Add problem$/i }).find((link) => link.hasAttribute("data-active"))!;
    expect(add).toHaveAttribute("aria-current", "page");
    expect(add).toHaveAttribute("data-active");
  });

  test("exposes Create disclosure with navigable problem and topic links", async () => {
    const view = renderShell();
    const disclosure = view.container.querySelector<HTMLDetailsElement>(".workspace-create")!;
    disclosure.open = true;
    await flush();
    expect(within(disclosure).getByRole("link", { name: "Add problem" })).toBeInTheDocument();
    expect(within(disclosure).getByRole("link", { name: "New topic" })).toBeInTheDocument();
    fireEvent.keyDown(disclosure, { key: "Escape" });
    await flush();
    expect(disclosure.open).toBe(false);
  });

  test("focused routes do not overwrite the normal sidebar preference", async () => {
    const view = renderShell();
    const shell = view.container.querySelector(".workspace-shell")!;
    await flush();
    setPathname("/app/learning/guide/study/step");
    await flush();
    expect(shell).toHaveAttribute("data-sidebar", "collapsed");
    expect(within(view.container.querySelector(".workspace-header") as HTMLElement).getByText("Study")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    await flush();
    expect(shell).toHaveAttribute("data-sidebar", "expanded");
    expect(localStorage.getItem("practice.workspace.sidebar")).toBeNull();
    setPathname("/app/problems");
    await flush();
    expect(shell).toHaveAttribute("data-sidebar", "expanded");
  });

  test("traps Tab focus inside open drawer", async () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    await flush();
    const dialog = screen.getByRole("dialog", { name: "Navigation menu" });
    const signOut = within(dialog).getByRole("button", { name: "Sign out" });
    signOut.focus();
    fireEvent.keyDown(window, { key: "Tab" });
    await flush();
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(signOut);
  });

  test("opens and closes mobile drawer with Escape", async () => {
    renderShell();
    const menu = screen.getByRole("button", { name: "Open navigation menu" });
    fireEvent.click(menu);
    await flush();
    expect(screen.getByRole("dialog", { name: "Navigation menu" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    await flush();
    expect(
      screen.queryByRole("dialog", { name: "Navigation menu" }),
    ).not.toBeInTheDocument();
    expect(menu).toHaveFocus();
  });

  test("sign out calls auth logout", async () => {
    renderShell();
    fireEvent.click(screen.getAllByRole("button", { name: "Sign out" })[0]!);
    await flush();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/login");
  });
});