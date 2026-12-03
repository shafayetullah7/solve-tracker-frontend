import { Title } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { createSignal, Show } from "solid-js";
import { AuthLayout } from "../components/auth/AuthLayout";
import { Button } from "../components/ui/Button";
import { FormAlert } from "../components/ui/FormAlert";
import { useAuth } from "../lib/auth/context";
import { paths } from "../router";

/** A GET/email scanner never activates an account. Only an explicit POST can. */
export default function VerifyEmail() {
  const location = useLocation();
  const auth = useAuth();
  const [pending, setPending] = createSignal(false);
  const [done, setDone] = createSignal(false);
  const [sent, setSent] = createSignal(false);
  const [error, setError] = createSignal<string>();
  const params = () => new URLSearchParams(location.search);
  const registrationId = () => params().get("registrationId") ?? "";
  const isLegacy = () => typeof window !== "undefined" &&
    new URLSearchParams(window.location.hash.slice(1)).get("purpose") === "legacy";

  async function confirm() {
    if (pending()) return;
    const id = registrationId();
    const token = typeof window === "undefined" ? "" :
      (new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
    if (!id || !token) { setError("Open the verification link from your email."); return; }
    setError(undefined);
    setPending(true);
    try {
      if (isLegacy()) {
        await auth.authApi.verifyExistingEmail(id, token);
        await auth.reloadSession();
      } else {
        await auth.authApi.verifyEmail(id, token);
      }
      // Remove secret from the browser address bar/history after successful consumption.
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      setDone(true);
    } catch {
      setError("The link is invalid, expired, or opened outside its registration session. Request a new email or restart registration.");
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    setPending(true);
    setError(undefined);
    try {
      await auth.authApi.resendVerification(registrationId());
      setSent(true);
    } catch {
      setError("Could not send a new verification email. Try again later or register again.");
    } finally { setPending(false); }
  }

  return (
    <AuthLayout title="Verify your email" description="Confirm mailbox ownership before using Practice."
      pageTitle="Verify email — Practice">
      <Title>Verify email — Practice</Title>
      <div class="space-y-4">
        <Show when={done()}>
          <FormAlert variant="success" prominent>Email verified successfully. You can sign in to Practice.</FormAlert>
        </Show>
        <Show when={sent()}>
          <FormAlert variant="success">A new verification message was requested. Check your inbox.</FormAlert>
        </Show>
        <Show when={error()}>
          {(message) => <FormAlert variant="error">{message()}</FormAlert>}
        </Show>
        <Show when={!done()}>
          <p class="text-sm text-muted">Open the link in the same browser that initiated registration, then confirm below. Existing-account verification also requires an active signed-in session.</p>
          <Button disabled={pending()} onClick={() => void confirm()}>
            {pending() ? "Checking…" : "Confirm email"}
          </Button>
          <Show when={!isLegacy()}>
            <Button variant="secondary" disabled={pending() || !registrationId()}
              onClick={() => void resend()}>Resend verification email</Button>
          </Show>
        </Show>
        <a class="text-sm text-brand underline" href={paths.login()}>Back to sign in</a>
      </div>
    </AuthLayout>
  );
}
