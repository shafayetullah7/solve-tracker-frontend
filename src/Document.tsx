import type { ParentProps } from "solid-js";
import { HydrationScript, getRequestEvent } from "@solidjs/web";

// The document shell (the index.html replacement), picked up by the
// src/Document.* convention; it must render the full <html> and ships no
// client JS. <HydrationScript /> is stripped from the prerendered shell in
// client mode and activates under `ssr: true`. Delete this file to fall
// back to the plugin's built-in shell.
export default function Document(props: ParentProps) {
  const event = getRequestEvent() as { nonce?: string | { script?: string | false } } | undefined;
  const scriptNonce = typeof event?.nonce === "string" ? event.nonce : event?.nonce?.script || undefined;
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico?v=practice" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" sizes="any" />
        <meta name="theme-color" content="#11665a" />
        <title>Practice</title>
        <script src="/appearance-init.js" nonce={scriptNonce} />
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
