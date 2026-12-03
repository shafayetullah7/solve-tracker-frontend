import type { ApiClient } from "../client";
import { ApiError } from "../errors";
import type { operations } from "../generated/backend";

type JsonInput<
  T extends { requestBody: { content: { "application/json": unknown } } },
> = T["requestBody"]["content"]["application/json"];
export type RegisterInput = JsonInput<operations["AuthController_register"]>;
export type LoginInput = JsonInput<operations["AuthController_login"]>;
export type ForgotPasswordInput = JsonInput<
  operations["AuthController_forgot"]
>;
export type ResetPasswordInput = JsonInput<operations["AuthController_reset"]>;
export type ChangePasswordInput = JsonInput<operations["AuthController_changePassword"]>;
export type SetPasswordInput = JsonInput<operations["AuthController_setPassword"]>;
type SessionJson =
  operations["AuthController_session"]["responses"][200]["content"]["application/json"];
export type AccountFlags = SessionJson["account"] & { emailVerified?: boolean };
export type AuthUser = SessionJson["user"];
/** Session probe includes `account`; login/register/refresh return `{ user }` only. */
export type SessionResponse = {
  user: AuthUser;
  account?: AccountFlags;
};
export type ForgotPasswordResponse =
  operations["AuthController_forgot"]["responses"][202]["content"]["application/json"];
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function parseAccount(value: unknown): AccountFlags | undefined {
  if (!isRecord(value)) return undefined;
  if (
    typeof value.googleLinked !== "boolean" ||
    typeof value.hasPassword !== "boolean" ||
    typeof value.emailVerified !== "boolean"
  )
    return undefined;
  return { googleLinked: value.googleLinked, hasPassword: value.hasPassword,
    emailVerified: value.emailVerified as boolean };
}

function session(value: unknown): SessionResponse {
  if (
    !isRecord(value) ||
    !isRecord(value.user) ||
    typeof value.user.id !== "string" ||
    typeof value.user.name !== "string" ||
    typeof value.user.email !== "string" ||
    typeof value.user.handle !== "string" ||
    value.user.handle.length === 0
  )
    throw new ApiError("contract", "Invalid session response.");
  const account = parseAccount(value.account);
  return {
    user: {
      id: value.user.id,
      name: value.user.name,
      email: value.user.email,
      handle: value.user.handle,
    },
    ...(account ? { account } : {}),
  };
}
// Every auth operation explicitly disables recovery, including the coordinator's
// read-only session probe. Phase 4 injects a recovery-disabled client instance.
export function createAuthApi(client: ApiClient) {
  const send = (path: string, body?: unknown, signal?: AbortSignal) =>
    client.request({
      path: `/auth/${path}`,
      method: "POST",
      body,
      signal,
      recoverAuth: false,
    });
  return {
    async register(input: RegisterInput, signal?: AbortSignal): Promise<{ registrationId: string }> {
      const value = await send("register", input, signal);
      if (!isRecord(value) || typeof value.registrationId !== "string")
        throw new ApiError("contract", "Invalid registration response.");
      return { registrationId: value.registrationId };
    },
    async verifyEmail(registrationId: string, token: string, signal?: AbortSignal): Promise<void> {
      await client.request({ path: "/auth/verify-email", method: "POST",
        body: { registrationId, token }, response: "empty", signal, recoverAuth: false });
    },
    async resendVerification(registrationId: string, signal?: AbortSignal): Promise<void> {
      await client.request({ path: "/auth/resend-verification", method: "POST",
        body: { registrationId }, response: "empty", signal, recoverAuth: false });
    },
    async requestEmailVerification(signal?: AbortSignal): Promise<void> {
      await client.request({ path: "/auth/request-email-verification", method: "POST",
        body: {}, response: "empty", signal, recoverAuth: false });
    },
    async verifyExistingEmail(registrationId: string, token: string, signal?: AbortSignal): Promise<void> {
      await client.request({ path: "/auth/verify-existing-email", method: "POST",
        body: { registrationId, token }, response: "empty", signal, recoverAuth: false });
    },
    async startGoogleLink(password: string): Promise<string> {
      const value = await client.request({ path: "/auth/google/link/start",
        method: "POST", body: { password }, recoverAuth: false });
      if (!isRecord(value) || typeof value.authorizationUrl !== "string" ||
        !value.authorizationUrl.startsWith("https://accounts.google.com/"))
        throw new ApiError("contract", "Invalid Google authorization URL.");
      return value.authorizationUrl;
    },
    async login(input: LoginInput, signal?: AbortSignal) {
      return session(await send("login", input, signal));
    },
    async getSession(signal?: AbortSignal) {
      return session(
        await client.request({
          path: "/auth/session",
          signal,
          recoverAuth: false,
        }),
      );
    },
    async refresh(signal?: AbortSignal) {
      return session(await send("refresh", undefined, signal));
    },
    async logout(signal?: AbortSignal): Promise<void> {
      await client.request({
        path: "/auth/logout",
        method: "POST",
        response: "empty",
        signal,
        recoverAuth: false,
      });
    },
    async forgotPassword(
      input: ForgotPasswordInput,
      signal?: AbortSignal,
    ): Promise<ForgotPasswordResponse> {
      const value = await send("forgot-password", input, signal);
      if (!isRecord(value) || typeof value.message !== "string")
        throw new ApiError("contract", "Invalid password recovery response.");
      return { message: value.message };
    },
    async resetPassword(
      input: ResetPasswordInput,
      signal?: AbortSignal,
    ): Promise<void> {
      await client.request({
        path: "/auth/reset-password",
        method: "POST",
        body: input,
        response: "empty",
        signal,
        recoverAuth: false,
      });
    },
    async changePassword(
      input: ChangePasswordInput,
      signal?: AbortSignal,
    ): Promise<void> {
      await client.request({
        path: "/auth/change-password",
        method: "POST",
        body: input,
        response: "empty",
        signal,
        recoverAuth: false,
      });
    },
    async setPassword(
      input: SetPasswordInput,
      signal?: AbortSignal,
    ): Promise<void> {
      await client.request({
        path: "/auth/set-password",
        method: "POST",
        body: input,
        response: "empty",
        signal,
        recoverAuth: false,
      });
    },
    async unlinkGoogle(signal?: AbortSignal): Promise<void> {
      await client.request({
        path: "/auth/google/link",
        method: "DELETE",
        response: "empty",
        signal,
        recoverAuth: false,
      });
    },
  };
}
