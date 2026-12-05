import { describe, expect, it } from "vitest";

import {
  DISMISS_FOR_MS,
  INSTALL_CAPTURE_SCRIPT,
  INSTALL_READY_EVENT,
  installHintFor,
  iosBrowserFor,
  isDismissalActive,
} from "@/components/pwa-install-capture";

const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const ANDROID_WEBVIEW =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36";
const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPHONE_INSTAGRAM = `${IPHONE_SAFARI} Instagram 350.0.0`;
const DESKTOP_CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

describe("install offer dismissal", () => {
  const now = Date.UTC(2026, 10, 26);

  it("hides the offer for a few days after closing it", () => {
    expect(isDismissalActive(String(now - 1000), now)).toBe(true);
    expect(isDismissalActive(String(now - DISMISS_FOR_MS), now)).toBe(false);
  });

  it("forgets the permanent dismissal stored by older versions", () => {
    expect(isDismissalActive("1", now)).toBe(false);
  });

  it("ignores missing, broken and future values", () => {
    expect(isDismissalActive(null, now)).toBe(false);
    expect(isDismissalActive("abc", now)).toBe(false);
    expect(isDismissalActive(String(now + 60_000), now)).toBe(false);
  });
});

describe("install instruction by device", () => {
  const base = { standalone: false, waitedForAndroid: true };

  it("tells iPhone users to use the Share menu", () => {
    expect(installHintFor(IPHONE_SAFARI, base)).toBe("ios");
  });

  it("sends in-app browsers to a real browser", () => {
    expect(installHintFor(IPHONE_INSTAGRAM, base)).toBe("in-app");
    expect(installHintFor(ANDROID_WEBVIEW, base)).toBe("in-app");
  });

  it("explains the Android menu only after giving the browser's own offer time", () => {
    expect(installHintFor(ANDROID_CHROME, { ...base, waitedForAndroid: false })).toBeNull();
    expect(installHintFor(ANDROID_CHROME, base)).toBe("android");
  });

  it("shows nothing on desktop or inside the installed app", () => {
    expect(installHintFor(DESKTOP_CHROME, base)).toBeNull();
    expect(installHintFor(IPHONE_SAFARI, { ...base, standalone: true })).toBeNull();
  });
});

describe("iOS browser", () => {
  const IPHONE_CHROME =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1";
  it("tells Chrome from Safari, since their Share buttons sit in different places", () => {
    expect(iosBrowserFor(IPHONE_CHROME)).toBe("chrome");
    expect(iosBrowserFor(IPHONE_SAFARI)).toBe("safari");
    expect(iosBrowserFor(IPHONE_SAFARI.replace("Version/18.1", "FxiOS/133.0"))).toBe("other");
    expect(installHintFor(IPHONE_CHROME, { standalone: false, waitedForAndroid: false })).toBe("ios");
  });
});

describe("early capture script", () => {
  it("keeps the browser's install event and announces it", () => {
    const listeners: Record<string, (event: unknown) => void> = {};
    const announced: string[] = [];
    const win: Record<string, unknown> = {
      addEventListener: (type: string, fn: (event: unknown) => void) => (listeners[type] = fn),
      dispatchEvent: (event: { type: string }) => announced.push(event.type),
    };
    new Function("window", "Event", "location", INSTALL_CAPTURE_SCRIPT)(
      win,
      class {
        constructor(public type: string) {}
      },
      { pathname: "/es/me/cards/cafe-demo" },
    );

    let prevented = false;
    const event = { preventDefault: () => (prevented = true) };
    listeners.beforeinstallprompt(event);

    expect(prevented).toBe(true);
    expect(win.__cirixInstallPrompt).toBe(event);
    expect(win.__cirixInstallPath).toBe("/es/me/cards/cafe-demo");
    expect(announced).toEqual([INSTALL_READY_EVENT]);
  });
});
