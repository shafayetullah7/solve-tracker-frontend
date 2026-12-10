import { createSignal, Show } from "solid-js";
import { createFormState } from "../../lib/forms/create-form-state";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/FormAlert";
import { ProfileSectionShell } from "./ProfileSectionShell";

export type ProfileAccountPanelProps = {
  logoutPending: boolean;
  revocationUnconfirmed: boolean;
  onLogout: () => void;
  onRetryLogout: () => void;
  onRequestPasswordReset: () => Promise<{ message: string }>;
  onChangePassword?: () => void;
  onDeleteAccount?: () => void;
};

export function ProfileAccountPanel(props: ProfileAccountPanelProps) {
  const reset = createFormState("auth");
  const [resetMessage, setResetMessage] = createSignal<string>();

  async function requestPasswordReset() {
    if (reset.pending()) return;
    reset.beginSubmit();
    reset.setPending(true);
    setResetMessage(undefined);
    try {
      const response = await props.onRequestPasswordReset();
      setResetMessage(response.message);
    } catch (error) {
      reset.applyApiError(error);
    } finally {
      reset.setPending(false);
    }
  }

  return (
    <ProfileSectionShell
      title="Security and session"
      description="Manage your password and sign-in session."
      titleId="profile-account-heading"
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">
        <Button
          variant="secondary"
          disabled={props.logoutPending}
          onClick={() => props.onLogout()}
        >
          {props.logoutPending ? "Signing out…" : "Sign out"}
        </Button>
        <Show when={props.onChangePassword}>
          <Button variant="secondary" onClick={() => props.onChangePassword?.()}>
            Change password
          </Button>
        </Show>
      </div>
      <div class="mt-4 space-y-2">
        <p class="text-sm text-muted">Send a password reset link to your account email.</p>
        <Button variant="secondary" disabled={reset.pending()} onClick={() => void requestPasswordReset()}>
          {reset.pending() ? "Sending…" : "Reset via email"}
        </Button>
        <Show when={resetMessage()}>
          <FormAlert variant="success">{resetMessage()}</FormAlert>
        </Show>
        <Show when={reset.formBanner()}>
          <FormAlert retryAfter={reset.retryAfter()}>{reset.formBanner()}</FormAlert>
        </Show>
      </div>
      <Show when={props.revocationUnconfirmed}>
        <p class="mt-4 text-sm text-warning" role="status">
          Sign-out may not have completed on the server.
        </p>
        <Button class="mt-2" variant="secondary" onClick={() => props.onRetryLogout()}>
          Retry sign-out
        </Button>
      </Show>
      <Show when={props.onDeleteAccount}>
        <div class="mt-6 rounded-control border border-line bg-danger-soft/30 p-4">
          <h3 class="text-label font-semibold text-danger">Delete account</h3>
          <p class="mt-2 text-sm text-muted">
            Permanently delete your account and all associated data. Exports do not include
            attempts or progress — download guides first if you need a copy.
          </p>
          <Button
            class="mt-4"
            variant="danger"
            onClick={() => props.onDeleteAccount?.()}
          >
            Delete account
          </Button>
        </div>
      </Show>
    </ProfileSectionShell>
  );
}