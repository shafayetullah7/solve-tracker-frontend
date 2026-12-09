import type { ServerAuthBootstrap } from "../lib/auth/server-session";

declare module "@solidjs/web" {
  interface RequestEventLocals {
    /** Unused. Document HTML does not receive an auth snapshot. */
    practiceAuthBootstrap?: ServerAuthBootstrap;
  }
}
