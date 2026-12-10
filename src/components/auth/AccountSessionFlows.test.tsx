import { rememberRegistrationReturn } from "../../lib/auth/registration-return";
import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";
import type { AuthStatus } from "../../lib/auth/context";
import ForgotPassword from "../../routes/forgot-password";
import ResetPassword from "../../routes/reset-password";
import VerifyEmail from "../../routes/verify-email";
import { PublicPeopleActions } from "../people/PublicPeopleActions";
import { ProfileAccountPanel } from "../profile/ProfileAccountPanel";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  auth: {
    status: vi.fn<() => AuthStatus>(),
    retryBootstrap: vi.fn(),
    authApi: {
      forgotPassword: vi.fn(),
      resetPassword: vi.fn(),
      verifyEmail: vi.fn(),
      verifyExistingEmail: vi.fn(),
    },
    coordinator: {
      runWithSessionLock: (task: () => Promise<void>) => task(),
    },
    reloadSession: vi.fn().mockResolvedValue(undefined),
    clearSession: vi.fn(),
    notifyPeersLoggedOut: vi.fn(),
  },
}));

vi.mock("../../lib/auth/context", () => ({ useAuth: () => mocks.auth }));
vi.mock("@solidjs/router", async (importOriginal) => ({
  ...await importOriginal<typeof import("@solidjs/router")>(),
  useNavigate: () => mocks.navigate,
  useLocation: () => ({ search: window.location.search }),
}));

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
  localStorage.clear();
  vi.clearAllMocks();
});

test("forgot password waits for session bootstrap before showing the form", () => {
  mocks.auth.status.mockReturnValue("checking");
  render(() => <ForgotPassword />);

  expect(screen.queryByRole("textbox", { name: "Email" })).toBeNull();
  expect(mocks.navigate).not.toHaveBeenCalled();
});

test("forgot password redirects signed-in visitors to Account & security", async () => {
  mocks.auth.status.mockReturnValue("authenticated");
  render(() => <ForgotPassword />);

  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith(
    "/app/profile#profile-security", { replace: true },
  ));
  expect(screen.queryByRole("textbox", { name: "Email" })).toBeNull();
});

test("signed-out visitors can still request a reset link", async () => {
  mocks.auth.status.mockReturnValue("anonymous");
  mocks.auth.authApi.forgotPassword.mockResolvedValue({ message: "Check your inbox." });
  render(() => <ForgotPassword />);

  await fireEvent.input(screen.getByRole("textbox", { name: "Email" }), {
    target: { value: "account@example.test" },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Send reset link" }));
  await screen.findByText("Check your inbox.");
  expect(mocks.auth.authApi.forgotPassword).toHaveBeenCalledWith({ email: "account@example.test" });
  expect(mocks.navigate).not.toHaveBeenCalled();
});

test("the Profile reset action sends a request and displays the response", async () => {
  const request = vi.fn().mockResolvedValue({ message: "Check your inbox." });
  render(() => (
    <ProfileAccountPanel
      logoutPending={false}
      revocationUnconfirmed={false}
      onLogout={() => {}}
      onRetryLogout={() => {}}
      onRequestPasswordReset={request}
    />
  ));
  await fireEvent.click(screen.getByRole("button", { name: "Reset via email" }));
  await screen.findByText("Check your inbox.");
  expect(request).toHaveBeenCalledTimes(1);
});

test("an emailed reset link works while signed in and signs out after a successful reset", async () => {
  const token = "a".repeat(43);
  const password = "new-example-password";
  window.history.replaceState({}, "", `/reset-password#token=${token}`);
  mocks.auth.status.mockReturnValue("authenticated");
  mocks.auth.authApi.resetPassword.mockResolvedValue(undefined);
  render(() => <ResetPassword />);

  expect(screen.getByRole("link", { name: "Request a new reset link" })).toHaveAttribute(
    "href", "/app/profile#profile-security",
  );
  await fireEvent.input(await screen.findByLabelText("New password"), { target: { value: password } });
  await fireEvent.input(screen.getByLabelText("Confirm password"), { target: { value: password } });
  await fireEvent.click(screen.getByRole("button", { name: "Update password" }));

  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith("/login"));
  expect(mocks.auth.authApi.resetPassword).toHaveBeenCalledWith({ token, password });
  expect(mocks.auth.clearSession).toHaveBeenCalledOnce();
  expect(mocks.auth.notifyPeersLoggedOut).toHaveBeenCalledOnce();
});

test("existing-account verification stays manual and returns to Account & security", async () => {
  window.history.replaceState({}, "", "/verify-email?registrationId=existing#token=proof&purpose=legacy");
  mocks.auth.status.mockReturnValue("authenticated");
  mocks.auth.authApi.verifyExistingEmail.mockResolvedValue(undefined);
  render(() => <VerifyEmail />);

  const confirm = await screen.findByRole("button", { name: "Confirm email" });
  expect(mocks.auth.authApi.verifyExistingEmail).not.toHaveBeenCalled();
  await fireEvent.click(confirm);
  await screen.findByText("Your email has been verified.");
  expect(mocks.auth.authApi.verifyExistingEmail).toHaveBeenCalledWith("existing", "proof");
  expect(screen.getByRole("link", { name: "Back to account security" })).toHaveAttribute(
    "href", "/app/profile#profile-security",
  );
});

test("new registration verification stays automatic and leads signed-out users to sign in", async () => {
  window.history.replaceState({}, "", "/verify-email?registrationId=new#token=proof&purpose=registration");
  mocks.auth.status.mockReturnValue("anonymous");
  mocks.auth.authApi.verifyEmail.mockResolvedValue(undefined);
  render(() => <VerifyEmail />);

  expect(await screen.findByRole("link", { name: "Continue to sign in" })).toHaveAttribute("href", "/login");
  expect(mocks.auth.authApi.verifyEmail).toHaveBeenCalledWith("new", "proof");
  expect(mocks.auth.authApi.verifyExistingEmail).not.toHaveBeenCalled();
});

test("registration verified in a new tab keeps the public starter list destination", async () => {
  const next = "/discover/lists/binary-search";
  rememberRegistrationReturn("pending-discover", next);
  window.history.replaceState(
    {}, "", "/verify-email?registrationId=pending-discover#token=proof&purpose=registration",
  );
  mocks.auth.status.mockReturnValue("anonymous");
  mocks.auth.authApi.verifyEmail.mockResolvedValue(undefined);
  render(() => <VerifyEmail />);

  const href = (await screen.findByRole("link", { name: "Continue to sign in" })).getAttribute("href")!;
  expect(new URL(href, window.location.origin).searchParams.get("next")).toBe(next);
});

test.each(["/app/u/ada", "/app/u/ada/topics/topic-1"])(
  "public people actions use the matching workspace page %s",
  (workspaceHref) => {
    mocks.auth.status.mockReturnValue("anonymous");
    const guest = render(() => <PublicPeopleActions workspaceHref={workspaceHref} />);
    const loginHref = screen.getByRole("link", { name: "Sign in" }).getAttribute("href")!;
    expect(new URL(loginHref, window.location.origin).searchParams.get("next")).toBe(workspaceHref);
    guest.unmount();

    mocks.auth.status.mockReturnValue("authenticated");
    render(() => <PublicPeopleActions workspaceHref={workspaceHref} />);
    expect(screen.getByRole("link", { name: "View in workspace" })).toHaveAttribute("href", workspaceHref);
    expect(screen.queryByRole("link", { name: /sign in|sign up/i })).toBeNull();
  },
);
