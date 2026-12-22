import { DICTS } from "@/i18n";
import { SITE_URL } from "@/lib/config";
import { LANGS } from "@/lib/types";
import { colors } from "@/theme";

// One web app manifest per language: the name under the app's icon comes from it. App.tsx links the right one.
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ file: `${lang}.json` }));

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const lang = LANGS.find((l) => `${l}.json` === file)!;
  const { appName, description, nav, log } = DICTS[lang];
  // Chrome shows these when it asks to install the app. Made by scripts/screenshots.spec.ts.
  const screenshot = (name: string, label: string) => ({
    src: `/screenshots/${lang}-${name}.png`,
    sizes: "824x1784",
    type: "image/png",
    form_factor: "narrow",
    label,
  });
  // Lets the page in the browser find out whether the app is installed (src/lib/install.ts). Android looks for the
  // address of the manifest the app was installed with, and browsers read only the first three entries here.
  const installed = [lang, ...LANGS.filter((l) => l !== lang)].slice(0, 3);
  return Response.json({
    id: "/", // The same app in every language
    lang,
    name: appName,
    short_name: appName,
    description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: colors.background,
    theme_color: colors.background,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    related_applications: installed.map((l) => ({ platform: "webapp", url: `${SITE_URL}/manifest/${l}.json`, id: `${SITE_URL}/` })),
    screenshots: [screenshot("today", nav.today), screenshot("urination", log.urinationTitle), screenshot("diary", nav.diary)],
  });
}
