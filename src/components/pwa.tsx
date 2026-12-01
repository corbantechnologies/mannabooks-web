"use client";

import { useEffect, useSyncExternalStore } from "react";

/** The browser's install offer (Chrome, Edge, Android), kept until the person chooses Install the app. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let offer: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e as InstallPrompt; tell(); });
  window.addEventListener("appinstalled", () => { offer = null; tell(); });
}

/** Registers the service worker (production only), so MannaBooks can be installed as an app on phones and computers. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}

/** Whether the browser offers to install the app now, and a function to show its install box. */
export function useInstall(): { can: boolean; install: () => Promise<void> } {
  const can = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => offer !== null, () => false);
  return {
    can,
    install: async () => {
      if (!offer) return;
      await offer.prompt();
      await offer.userChoice;
      offer = null;
      tell();
    },
  };
}
