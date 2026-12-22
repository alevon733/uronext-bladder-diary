/** Where the app is published. Links to the preview image need the full address. */
export const SITE_URL = "https://diary.uronext.app";

/** Address of the UroNext backend. Without it the app works, minus reminders and the doctor's details. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || null;

/** Set NEXT_PUBLIC_DRINKING_PLAN=off to release the app without the drinking plan. */
export const PLAN_ENABLED = process.env.NEXT_PUBLIC_DRINKING_PLAN !== "off";

/** Shown at the bottom of Settings. Version and date come from package.json. */
export const VERSION = process.env.NEXT_PUBLIC_APP_VERSION!;
export const RELEASE_DATE = process.env.NEXT_PUBLIC_RELEASE_DATE!;
/** The first 6 digits of the Git commit. Empty when the build doesn't know it. */
export const BUILD = process.env.NEXT_PUBLIC_BUILD!;
