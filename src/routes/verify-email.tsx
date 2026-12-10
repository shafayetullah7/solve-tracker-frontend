import { useLocation } from "@solidjs/router";
import { createEffect, createSignal, onSettled, Show } from "solid-js";
import { AuthLayout } from "../components/auth/AuthLayout";
import { Button } from "../components/ui/Button";
import { FormAlert } from "../components/ui/FormAlert";
import { loginPathWithReturn, safeReturnPath } from "../lib/auth/forms";
import { readRegistrationReturn } from "../lib/auth/registration-return";
import { useAuth } from "../lib/auth/context";
import { paths } from "../router";

type VerificationLink = { token: string; purpose: "registration" | "legacy" };

export default function VerifyEmail() {
  const location = useLocation();
  const auth = useAuth();
  const [loaded, setLoaded] = createSignal(false);
  const [link, setLink] = createSignal<VerificationLink>();
  const [pending, setPending] = createSignal(false);
  const [done, setDone] = createSignal(false);
  const [sent, setSent] = createSignal(false);
  const [error, setError] = createSignal<string>();
  const [storedReturn, setStoredReturn] = createSignal<{ id: string; path: string }>();
  const registrationId = () => new URLSearchParams(location.search).get("registrationId") ?? "";
  const isLegacy = () => link()?.purpose === "legacy";
  const signedIn = () => auth.status() === "authenticated";
  const returnPath = () => {
    if (isLegacy() || !registrationId()) return undefined;
    const stored = storedReturn();
    return safeReturnPath(new URLSearchParams(location.search).get("next")) ??
      (stored?.id === registrationId() ? stored.path : undefined);
  };
  const accountHref = () => signedIn()
    ? `${paths.app.profile()}#profile-security`
    : loginPathWithReturn(returnPath(), paths.login());

  function readVerificationLink() {
    const id = registrationId();
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const token = fragment.get("token");
    const purpose = fragment.get("purpose");
    const next = purpose !== "legacy" && id ? readRegistrationReturn(id) : undefined;
    setStoredReturn(next ? { id, path: next } : undefined);
    setLoaded(true);
    if (id && token && (purpose === "registration" || purpose === "legacy")) {
      if (link()?.token === token && link()?.purpose === purpose && !done()) return;
      setLink({ token, purpose });
      setPending(false);
      setDone(false);
      setError(undefined);
      setSent(false);
    } else {
      setLink(undefined);
      setPending(false);
      setDone(Boolean(id && !token && window.history.state?.verifiedRegistration === id));
      setError(!id || window.location.hash ? "Open the most recent verification link from Practice." : undefined);
    }
  }

  onSettled(() => {
    readVerificationLink();
    window.addEventListener("hashchange", readVerificationLink);
    return () => window.removeEventListener("hashchange", readVerificationLink);
  });

  createEffect(
    () => link(),
    (proof) => {
      if (proof?.purpose === "registration") void confirm();
    },
  );

  async function confirm() {
    const proof = link();
    const id = registrationId();
    if (!proof || !id || pending() || done()) return;
    setPending(true);
    setError(undefined);
    setSent(false);
    try {
      if (proof.purpose === "legacy") {
        await auth.authApi.verifyExistingEmail(id, proof.token);
      } else {
        await auth.authApi.verifyEmail(id, proof.token);
      }
      if (link() !== proof || registrationId() !== id) return;
      setDone(true);
      // Keep only the non-secret completion state for reloads of this tab.
      window.history.replaceState(
        { ...window.history.state, verifiedRegistration: id },
        "",
        window.location.pathname + window.location.search,
      );
      if (proof.purpose === "legacy") await auth.reloadSession().catch(() => {});
    } catch {
      if (link() !== proof || registrationId() !== id) return;
      setError(proof.purpose === "legacy"
        ? "Sign in to the same account in the browser that requested this link, then try again."
        : "Use the most recent link in the browser that started registration. If it expired, request a new email or register again.");
    } finally {
      if (link() === proof && registrationId() === id) setPending(false);
    }
  }

  async function resend() {
    if (!registrationId() || isLegacy() || pending() || done()) return;
    setPending(true);
    setError(undefined);
    setSent(false);
    try {
      await auth.authApi.resendVerification(registrationId());
      setSent(true);
    } catch {
      setError("Could not send a new email. Try again in a minute or restart registration.");
    } finally {
      setPending(false);
    }
  }

  const title = () => {
    if (done()) return "Email verified";
    if (loaded() && registrationId() && !link()) return "Check your inbox";
    if (link()?.purpose === "registration" && pending()) return "Verifying your email…";
    return "Verify your email";
  };

  return (
    <AuthLayout title={title()} pageTitle="Verify email — Practice">
      <div class="space-y-4">
        <Show when={done()} fallback={
          <>
            <Show when={loaded() && registrationId() && !link()}>
              <p class="text-sm text-muted">Open the verification email from Practice in this browser to continue.</p>
            </Show>
            <Show when={link()?.purpose === "registration" && pending()}>
              <p role="status" class="text-sm text-muted">Checking your verification link…</p>
            </Show>
            <Show when={sent()}>
              <FormAlert variant="success">A new verification email was requested. Check your inbox.</FormAlert>
            </Show>
            <Show when={error()}>
              {(message) => <FormAlert variant="error">{message()}</FormAlert>}
            </Show>
            <div class="flex flex-wrap items-center gap-3">
              <Show when={isLegacy()}>
                <Button disabled={pending()} onClick={() => void confirm()}>
                  {pending() ? "Checking…" : "Confirm email"}
                </Button>
              </Show>
              <Show when={link()?.purpose === "registration" && error()}>
                <Button disabled={pending()} onClick={() => void confirm()}>Try again</Button>
              </Show>
              <Show when={loaded() && registrationId() && !isLegacy() && (!link() || error())}>
                <Button variant="secondary" disabled={pending()} onClick={() => void resend()}>
                  Resend email
                </Button>
                <Show when={auth.status() === "anonymous"}>
                  <a class="text-sm text-brand underline" href={loginPathWithReturn(returnPath(), paths.register())}>Change email address</a>
                </Show>
              </Show>
              <Show when={auth.status() !== "checking"}>
                <a class="text-sm text-brand underline" href={accountHref()}>
                  {signedIn() ? "Back to account security" : "Back to sign in"}
                </a>
              </Show>
            </div>
          </>
        }>
          <FormAlert variant="success" prominent>Your email has been verified.</FormAlert>
          <Show when={auth.status() !== "checking"}>
            <a class="ui-button" data-variant="primary" href={accountHref()}>
              {signedIn() ? "Back to account security" : "Continue to sign in"}
            </a>
          </Show>
        </Show>
      </div>
    </AuthLayout>
  );
}
