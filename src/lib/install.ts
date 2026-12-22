/** Which instructions fit the browser on an iPhone or iPad. Safari's versions differ in where the Share button is. */
export type IosBrowser = "safari27" | "safari26" | "safari18" | "chrome" | "inApp";

const IN_APP = /FBAN|FBAV|Instagram|Line\/|GSA\/|LinkedInApp|Snapchat|Pinterest|TikTok|musical_ly|MicroMessenger/;

/** Safari no longer reports the real iOS version, so this reads its own version. When unsure: the newest Safari. */
export function iosBrowser(userAgent: string): IosBrowser {
  // A page shown inside another app usually lacks "Safari" in its name.
  if (IN_APP.test(userAgent) || !/Safari\//.test(userAgent)) return "inApp";
  if (/CriOS\//.test(userAgent)) return "chrome";
  if (/FxiOS|EdgiOS|OPT\/|DuckDuckGo|Ddg\/|YaBrowser/.test(userAgent)) return "safari27";
  const version = Number(userAgent.match(/Version\/(\d+)/)?.[1] ?? 27);
  return version >= 27 ? "safari27" : version === 26 ? "safari26" : "safari18";
}

/** Android browsers, but not pages shown inside another app, which can't install anything. */
export const isAndroidBrowser = (userAgent: string) => /Android/.test(userAgent) && !/; wv\)/.test(userAgent) && !IN_APP.test(userAgent);

type RelatedApps = { getInstalledRelatedApps?: () => Promise<unknown[]> };

/** Chrome and Edge can tell a page whether its app is installed. Safari and Firefox can't. */
export const canFindApp = () => "getInstalledRelatedApps" in navigator;

/** Is the app installed on this device? The manifest names it under related_applications. */
export async function findApp(): Promise<boolean> {
  try {
    return ((await (navigator as RelatedApps).getInstalledRelatedApps?.()) ?? []).length > 0;
  } catch {
    return false;
  }
}
