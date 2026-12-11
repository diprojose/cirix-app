import { describe, expect, it } from "vitest";

import {
  INSTALL_CAPTURE_SCRIPT,
  INSTALL_READY_EVENT,
  iosInstallGuideFor,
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

describe("iPhone install guide", () => {
  const base = { standalone: false, maxTouchPoints: 5 };
  const SAFARI_26 = IPHONE_SAFARI.replace("Version/18.1", "Version/26.0");
  const IPHONE_CHROME = IPHONE_SAFARI.replace("Version/18.1", "CriOS/131.0");
  const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";

  it("points at the Share button where each browser keeps it", () => {
    expect(iosInstallGuideFor(IPHONE_SAFARI, base)).toBe("safari");
    expect(iosInstallGuideFor(SAFARI_26, base)).toBe("safari-menu");
    expect(iosInstallGuideFor(IPHONE_CHROME, base)).toBe("chrome");
    expect(iosInstallGuideFor(IPAD, base)).toBe("safari");
  });

  it("is not offered inside the installed app or where home screen apps cannot be added", () => {
    expect(iosInstallGuideFor(IPHONE_SAFARI, { ...base, standalone: true })).toBeNull();
    expect(iosInstallGuideFor(IPHONE_INSTAGRAM, base)).toBeNull();
    expect(iosInstallGuideFor(IPHONE_SAFARI.replace("Version/18.1", "FxiOS/133.0"), base)).toBeNull();
  });

  it("leaves Android and computers to the browser's own install offer", () => {
    expect(iosInstallGuideFor(ANDROID_CHROME, base)).toBeNull();
    expect(iosInstallGuideFor(ANDROID_WEBVIEW, base)).toBeNull();
    expect(iosInstallGuideFor(DESKTOP_CHROME, base)).toBeNull();
    expect(iosInstallGuideFor(IPAD, { ...base, maxTouchPoints: 0 })).toBeNull();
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
