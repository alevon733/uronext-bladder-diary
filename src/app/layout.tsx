import type { Metadata, Viewport } from "next";
import { App } from "@/components/App";
import { SITE_URL } from "@/lib/config";
import { colors, colorVariables } from "@/theme";
import "./globals.css";

const title = "UroNext | Bladder Diary";
const description = "Log drinks, urinations and leaks for a few days and share a PDF with your doctor.";
// Drawn by scripts/make-icons.mjs
const image = { url: "/og.png", width: 1200, height: 630, alt: title };

// The page title, the installed app's name and the manifest depend on the language: see App.tsx.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  description,
  openGraph: { type: "website", siteName: "UroNext", url: "/", title, description, images: [image] },
  twitter: { card: "summary_large_image", title, description, images: [image] },
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, statusBarStyle: "default" },
  formatDetection: { telephone: false, date: false },
  robots: { index: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: colors.background,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style dangerouslySetInnerHTML={{ __html: colorVariables }} />
      </head>
      <body>
        <App>{children}</App>
      </body>
    </html>
  );
}
