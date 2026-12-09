import { createEffect, onSettled } from "solid-js";
import { useAuth } from "../../lib/auth/context";
import { bindDiscoverTrackFlush, initDiscoverTrack } from "../../lib/discover/track";

export function DiscoverTrackBootstrap() {
  const auth = useAuth();

  createEffect(
    () => auth.status(),
    (status) => {
      if (status === "authenticated") {
        initDiscoverTrack(auth.productClient);
      }
    },
  );

  onSettled(() => bindDiscoverTrackFlush());

  return null;
}