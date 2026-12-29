import { CSPProvider } from "@base-ui/react/csp-provider";
import { DEFAULT_SETTINGS, type Palette, readSettings, withUser } from "@invest/db";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { Providers } from "@/components/shell/providers";
import { ServiceWorker } from "@/components/shell/service-worker";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/brand";
import { getDatabase } from "@/server/database";
import { getViewer } from "@/server/viewer";
import "./globals.css";

const archivo = localFont({
  src: "../fonts/archivo-latin.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s, ${APP_NAME}` },
  description: APP_DESCRIPTION,
  robots: { index: false, follow: false },
  icons: { icon: { url: "/icons/icon.svg", type: "image/svg+xml" }, apple: "/icons/apple-180.png" },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0b",
  colorScheme: "dark",
  viewportFit: "cover",
};

/** A failure here must not take the page down. The page reads the same database and reports the problem itself. */
async function readPalette(): Promise<Palette> {
  try {
    const viewer = await getViewer();
    if (!viewer) return DEFAULT_SETTINGS.palette;
    return (await withUser(await getDatabase(), viewer.userId, readSettings)).palette;
  } catch {
    return DEFAULT_SETTINGS.palette;
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading the headers also makes every page render per request, which the nonce depends on.
  const policy = (await headers()).get("content-security-policy");
  const nonce = policy?.match(/'nonce-([^']+)'/)?.[1];
  return (
    <html lang="en" className={archivo.variable} data-palette={await readPalette()}>
      <body className="font-sans">
        <CSPProvider nonce={nonce}>
          <Providers now={Date.now()}>{children}</Providers>
        </CSPProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
