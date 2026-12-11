import { describe, expect, it } from "vitest";

import {
  INSTALL_CAPTURE_SCRIPT,
  INSTALL_READY_EVENT,
  opensShareToInstall,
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

describe("iPhone install button", () => {
  const base = { standalone: false, maxTouchPoints: 5, canShare: true };
  const IPHONE_CHROME = IPHONE_SAFARI.replace("Version/18.1", "CriOS/131.0");
  const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";

  it("opens the Share menu on iPhone and iPad, in Safari or Chrome", () => {
    expect(opensShareToInstall(IPHONE_SAFARI, base)).toBe(true);
    expect(opensShareToInstall(IPHONE_CHROME, base)).toBe(true);
    expect(opensShareToInstall(IPAD, base)).toBe(true);
  });

  it("is not offered inside the installed app, in-app browsers or without the Share menu", () => {
    expect(opensShareToInstall(IPHONE_SAFARI, { ...base, standalone: true })).toBe(false);
    expect(opensShareToInstall(IPHONE_INSTAGRAM, base)).toBe(false);
    expect(opensShareToInstall(IPHONE_SAFARI, { ...base, canShare: false })).toBe(false);
  });

  it("leaves Android and computers to the browser's own install offer", () => {
    expect(opensShareToInstall(ANDROID_CHROME, base)).toBe(false);
    expect(opensShareToInstall(ANDROID_WEBVIEW, base)).toBe(false);
    expect(opensShareToInstall(DESKTOP_CHROME, base)).toBe(false);
    expect(opensShareToInstall(IPAD, { ...base, maxTouchPoints: 0 })).toBe(false);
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
