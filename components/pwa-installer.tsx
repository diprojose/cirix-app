"use client";

import { CloseIcon } from "@/components/store/icons";
import { useLocale } from "@/components/locale-provider";
import { pick } from "@/lib/locale";
import {
  INSTALL_READY_EVENT,
  installHintFor,
  iosBrowserFor,
  isDismissalActive,
  type BeforeInstallPromptEvent,
  type InstallWindow,
} from "@/components/pwa-install-capture";
import { appKeyForPath } from "@/lib/pwa/business-app";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

// LocalStorage key holding when the person last closed the install offer.
const DISMISS_KEY = "pwa-install-dismissed";

/** The customer's own area, which is what the installed app opens. */
const CUSTOMER_AREA = /^\/(?:es\/|en\/)?me(?:\/|$)/;

/** How long Android waits for the browser's own install offer before explaining the menu route. */
const ANDROID_HINT_DELAY_MS = 4000;

const subscribeToNothing = () => () => undefined;

function readDismissed(): boolean {
  try {
    return isDismissalActive(localStorage.getItem(DISMISS_KEY), Date.now());
  } catch {
    return false;
  }
}

/**
 * Client component that powers the PWA install experience.
 *
 * Responsibilities:
 *  - Registers the service worker (`/sw.js`) once the page has loaded.
 *  - On Android/Chromium, shows a custom install button. The browser's
 *    `beforeinstallprompt` event usually fires before React hydrates, so an
 *    inline script in the root layout captures it early (see
 *    `pwa-install-capture.ts`) and this component picks it up.
 *  - When the browser cannot install directly (iOS Safari, Android without the
 *    event, in-app browsers), shows a short instruction instead.
 *
 * The offer only shows in the customer's area. Closing it hides it for a few days.
 * Renders nothing when the app is already running as an installed PWA.
 */
export function PwaInstaller() {
  const locale = useLocale();
  const pathname = usePathname();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window === "undefined" ? null : ((window as InstallWindow).__cirixInstallPrompt ?? null),
  );
  const [dismissed, setDismissed] = useState(() => typeof window !== "undefined" && readDismissed());
  const [installed, setInstalled] = useState(false);
  const [waitedForAndroid, setWaitedForAndroid] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  // The server cannot know the device, so the first render on the client must match it.
  const hydrated = useSyncExternalStore(subscribeToNothing, () => true, () => false);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Storage unavailable (private mode) — dismissal lasts this session only.
    }
  };

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const register = () =>
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .catch((error) => console.error("Service worker registration failed", error));
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }

    const win = window as InstallWindow;
    const pickUp = () => setInstallEvent(win.__cirixInstallPrompt ?? null);
    // Late events (after hydration) still reach the early listener, which re-announces them.
    window.addEventListener(INSTALL_READY_EVENT, pickUp);
    const onInstalled = () => {
      win.__cirixInstallPrompt = undefined;
      setInstallEvent(null);
      setInstalled(true);
    };
    window.addEventListener("appinstalled", onInstalled);
    pickUp();

    const timer = window.setTimeout(() => setWaitedForAndroid(true), ANDROID_HINT_DELAY_MS);
    return () => {
      window.removeEventListener(INSTALL_READY_EVENT, pickUp);
      window.removeEventListener("appinstalled", onInstalled);
      window.clearTimeout(timer);
    };
  }, []);

  if (!hydrated || installed || dismissed || !CUSTOMER_AREA.test(pathname ?? "")) return null;

  const closeLabel = pick(locale, { es: "Cerrar", en: "Close" });

  // The event belongs to the app (manifest) of the page it was captured on: a card's
  // business app or the generic Cirix one. Offer it only on a page of that same app.
  const capturedPath = typeof window === "undefined" ? undefined : (window as InstallWindow).__cirixInstallPath;
  const sameApp = capturedPath !== undefined && appKeyForPath(capturedPath) === appKeyForPath(pathname ?? "");

  if (installEvent && sameApp) {
    return (
      <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={async () => {
            await installEvent.prompt();
            const { outcome } = await installEvent.userChoice;
            // A prompt event can be used only once.
            (window as InstallWindow).__cirixInstallPrompt = undefined;
            setInstallEvent(null);
            if (outcome === "accepted") setInstalled(true);
          }}
          className="inline-flex min-h-11 items-center whitespace-nowrap rounded-pill bg-accent-fill px-5 text-label font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-fill focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          {pick(locale, { es: "Instalar app", en: "Install app" })}
        </button>
        <DismissButton label={closeLabel} onClick={dismiss} />
      </div>
    );
  }

  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  const hint = installHintFor(navigator.userAgent, { standalone, waitedForAndroid });
  if (!hint) return null;

  // iOS never lets a page install itself, but people still look for the button:
  // offer it and explain the Share menu steps for their browser when tapped.
  if (hint === "ios") {
    const browser = iosBrowserFor(navigator.userAgent);
    const steps =
      browser === "chrome"
        ? pick(locale, {
            es: [
              "Toca el botón Compartir (cuadro con flecha ↑) en la barra de dirección, arriba a la derecha.",
              "Toca «Agregar a la pantalla de inicio». Si no aparece, desliza la lista hacia abajo.",
              "Toca «Agregar».",
            ],
            en: [
              "Tap the Share button (square with ↑ arrow) in the address bar, top right.",
              "Tap “Add to Home Screen”. If it is not there, scroll the list down.",
              "Tap “Add”.",
            ],
          })
        : browser === "safari"
          ? pick(locale, {
              es: [
                "Toca el botón Compartir (cuadro con flecha ↑) en la barra de abajo. Si no lo ves, toca ··· primero.",
                "Desliza y toca «Agregar a inicio» o «Agregar a la pantalla de inicio».",
                "Toca «Agregar».",
              ],
              en: [
                "Tap the Share button (square with ↑ arrow) in the bottom bar. If you cannot see it, tap ··· first.",
                "Scroll and tap “Add to Home Screen”.",
                "Tap “Add”.",
              ],
            })
          : pick(locale, {
              es: ["Abre esta página en Safari o Chrome para poder instalar la app."],
              en: ["Open this page in Safari or Chrome to install the app."],
            });

    return (
      <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[min(92vw,24rem)] -translate-x-1/2 flex-col items-center gap-2 print:hidden">
        {showSteps && (
          <div role="dialog" aria-label={pick(locale, { es: "Cómo instalar la app", en: "How to install the app" })} className="w-full rounded-lg bg-accent-fill px-4 py-3 text-caption text-on-accent shadow-float">
            <p className="font-semibold">{pick(locale, { es: "Cómo instalar la app", en: "How to install the app" })}</p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5">
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={showSteps}
            onClick={() => setShowSteps((open) => !open)}
            className="inline-flex min-h-11 items-center whitespace-nowrap rounded-pill bg-accent-fill px-5 text-label font-semibold text-on-accent shadow-accent transition-colors hover:bg-accent-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-fill focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            {pick(locale, { es: "Instalar app", en: "Install app" })}
          </button>
          <DismissButton label={closeLabel} onClick={dismiss} />
        </div>
      </div>
    );
  }

  const text = {
    "in-app": {
      es: "Para instalar la app, abre esta página en Chrome o Safari.",
      en: "To install the app, open this page in Chrome or Safari.",
    },
    android: {
      es: "Para instalar: abre el menú ⋮ del navegador y toca «Instalar app» o «Agregar a la pantalla principal».",
      en: "To install: open the browser menu ⋮ and tap “Install app” or “Add to Home screen”.",
    },
  }[hint];

  return (
    <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[min(92vw,24rem)] -translate-x-1/2 items-center gap-2 print:hidden">
      <p className="flex-1 rounded-lg bg-accent-fill px-4 py-2.5 text-center text-caption text-on-accent shadow-float">
        {pick(locale, text)}
      </p>
      <DismissButton label={closeLabel} onClick={dismiss} />
    </div>
  );
}

/** Small round close control that hides the install prompt. */
function DismissButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-pill bg-accent-fill text-on-accent shadow-float transition-colors hover:bg-accent-fill-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
    >
      <CloseIcon className="h-4 w-4" />
    </button>
  );
}
