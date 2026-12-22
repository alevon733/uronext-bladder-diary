import type { Metadata, Viewport } from "next";
import { App } from "@/components/App";
import { colors, colorVariables } from "@/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "UroNext Bladder diary",
  description: "Log drinks, urinations and leaks for a few days and share a PDF with your doctor.",
  applicationName: "UroNext Bladder diary",
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Bladder diary", statusBarStyle: "default" },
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
