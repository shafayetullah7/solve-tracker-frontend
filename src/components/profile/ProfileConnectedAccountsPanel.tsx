import { Show, createSignal } from "solid-js";
import { isGoogleOAuthEnabled } from "../../lib/auth/google-oauth";
import { GOOGLE_PRACTICE_LOGOUT_NOTE } from "../../lib/auth/oauth-error-copy";
import type { AccountFlags } from "../../lib/api/modules/auth.api";
import { IconGoogle } from "../../icons/IconGoogle";
import { Button } from "../ui/Button";
import { ProfileSectionShell } from "./ProfileSectionShell";

export type ProfileConnectedAccountsPanelProps = {
  account: () => AccountFlags | undefined;
  unlinkPending: boolean;
  oauthBanner?: string;
  onUnlink: () => void;
  onSetPassword: () => void;
  onLinkGoogle: (password: string) => Promise<void>;
  onRequestEmailVerification: () => Promise<void>;
};

export function ProfileConnectedAccountsPanel(
  props: ProfileConnectedAccountsPanelProps,
) {
  const flags = () => props.account();
  const [linkPassword, setLinkPassword] = createSignal("");
  const [linkPending, setLinkPending] = createSignal(false);
  const [linkError, setLinkError] = createSignal<string>();
  const [verificationStatus, setVerificationStatus] = createSignal<string>();
  const [verificationPending, setVerificationPending] = createSignal(false);
  async function requestVerification() {
    if (verificationPending()) return;
    setVerificationPending(true);
    try {
      await props.onRequestEmailVerification();
      setVerificationStatus("Verification email requested. Open the message in this browser.");
    } catch {
      setVerificationStatus("Verification could not be sent. Please try again later.");
    } finally { setVerificationPending(false); }
  }
  async function link() {
    if (linkPending() || !linkPassword()) return;
    setLinkPending(true);
    setLinkError(undefined);
    try { await props.onLinkGoogle(linkPassword()); }
    catch { setLinkError("Verify your email and password before linking Google."); setLinkPending(false); }
  }
  const googleEnabled = isGoogleOAuthEnabled();

  return (
    <ProfileSectionShell
      title="Connected accounts"
      description="Link Google for one-click sign-in, or manage an existing connection."
      titleId="profile-connected-accounts-heading"
    >
      <Show when={props.oauthBanner}>
        {(message) => (
          <p class="mb-4 text-sm text-muted" role="status">
            {message()}
          </p>
        )}
      </Show>
      <Show when={flags()?.emailVerified === false}>
        <section class="mb-4 space-y-2 rounded-control border border-line p-4">
          <p class="text-sm">Your email address has not been verified.</p>
          <Button variant="secondary" disabled={verificationPending()}
            onClick={() => void requestVerification()}>
            {verificationPending() ? "Sending…" : "Verify my email"}
          </Button>
          <Show when={verificationStatus()}>{(status) =>
            <p role="status" class="text-sm text-muted">{status()}</p>
          }</Show>
        </section>
      </Show>
      <Show
        when={flags()?.googleLinked}
        fallback={
          <Show when={googleEnabled}>
            <div class="space-y-3">
              <label class="block text-sm font-medium" for="google-link-password">Confirm your password to link Google</label>
              <input id="google-link-password" class="ui-field" type="password"
                autocomplete="current-password" value={linkPassword()}
                onInput={e => setLinkPassword(e.currentTarget.value)} />
              <Show when={linkError()}>{(value) =>
                <p role="alert" class="text-sm text-danger">{value()}</p>
              }</Show>
              <Button variant="secondary" disabled={linkPending() || !linkPassword()}
                onClick={() => void link()}>
                <IconGoogle class="size-5 shrink-0" />
                {linkPending() ? "Connecting…" : "Link Google account"}
              </Button>
            </div>
          </Show>
        }
      >
        <p class="text-sm text-ink">
          Google is linked to this account.
        </p>
        <Show
          when={flags()?.hasPassword}
          fallback={
            <div class="mt-4 space-y-3">
              <p class="text-sm text-muted">
                Set a password on this account before you can unlink Google.
              </p>
              <Button variant="secondary" onClick={() => props.onSetPassword()}>
                Set password
              </Button>
            </div>
          }
        >
          <Button
            class="mt-4"
            variant="secondary"
            disabled={props.unlinkPending}
            onClick={() => props.onUnlink()}
          >
            {props.unlinkPending ? "Unlinking…" : "Unlink Google"}
          </Button>
        </Show>
      </Show>
      <Show when={!googleEnabled && !flags()?.googleLinked}>
        <p class="text-sm text-muted">Google sign-in is not enabled in this environment.</p>
      </Show>
      <Show when={googleEnabled}>
        <p class="mt-4 text-xs text-muted">{GOOGLE_PRACTICE_LOGOUT_NOTE}</p>
      </Show>
    </ProfileSectionShell>
  );
}