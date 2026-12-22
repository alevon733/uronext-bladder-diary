import { describe, expect, it } from "vitest";
import { iosBrowser, isAndroidBrowser } from "@/lib/install";

const iphone = (rest: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;

describe("browser on iPhone and iPad", () => {
  it.each([
    ["safari27", iphone("Version/27.0 Mobile/15E148 Safari/604.1")],
    ["safari26", iphone("Version/26.2 Mobile/15E148 Safari/604.1")],
    ["safari18", iphone("Version/18.5 Mobile/15E148 Safari/604.1")],
    ["safari26", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15"],
    ["chrome", iphone("CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1")],
    ["safari27", iphone("FxiOS/146.0 Mobile/15E148 Safari/605.1.15")],
    ["inApp", iphone("Mobile/15E148 Instagram 400.0.0.0 (iPhone15,2; iOS 18_7)")],
    ["inApp", iphone("Mobile/15E148")],
  ])("is %s", (browser, userAgent) => expect(iosBrowser(userAgent)).toBe(browser));
});

it("leaves out Android pages inside another app", () => {
  const android = (build: string) => `Mozilla/5.0 (Linux; Android 16; Pixel 9${build}) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36`;
  expect(isAndroidBrowser(android(""))).toBe(true);
  expect(isAndroidBrowser(android("; wv"))).toBe(false);
  expect(isAndroidBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36")).toBe(false);
});
