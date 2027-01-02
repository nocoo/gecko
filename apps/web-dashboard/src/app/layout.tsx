import { AccentProvider } from "@nocoo/basalt/providers/accent";
import { ThemeProvider } from "@nocoo/basalt/providers/theme";
import type { Metadata, Viewport } from "next";
import googleFonts from "next/font/google";

import { AppShell } from "@/components/layout/app-shell";
import "./globals.css";

const Inter = googleFonts.Inter;
const DM_Sans = googleFonts.DM_Sans;

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  weight: ["400", "500", "600", "700"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f2" },
    { media: "(prefers-color-scheme: dark)", color: "#131313" },
  ],
};

const HEXLY_ICON_BASE = "https://hexly.ai/api/projects/nocoo/gecko";

export const metadata: Metadata = {
  metadataBase: new URL("https://gecko.hexly.ai"),
  title: "gecko - Screen Time Dashboard",
  description: "Personal screen time tracking and focus analytics",
  appleWebApp: {
    capable: true,
    title: "Gecko",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: `${HEXLY_ICON_BASE}/favicon.ico`, sizes: "any" },
      { url: `${HEXLY_ICON_BASE}/favicon-32.png`, sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: `${HEXLY_ICON_BASE}/apple-touch-icon.png`, sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "gecko - Screen Time Dashboard",
    description: "Personal screen time tracking and focus analytics",
    type: "website",
    // opengraph-image.png in src/app/ is auto-discovered by Next.js
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Cloudflare Access (ARCH-04): explicit credentialed manifest link; metadata.manifest omitted */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        {/* Blocking script: apply dark/light class and data-mode before first paint to prevent FOUC */}
        <script
          // eslint-disable-next-line react/no-danger -- static inline theme bootstrap avoids pre-hydration FOUC
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem("theme");var d=window.matchMedia("(prefers-color-scheme:dark)").matches;var isDark=s==="dark"||(s!=="light"&&d);document.documentElement.classList.toggle("dark",isDark);document.documentElement.classList.toggle("light",!isDark);document.documentElement.dataset.mode=isDark?"dark":"light"}catch(e){}})()`,
          }}
        />
      </head>
      <body className={`${inter.variable} ${dmSans.variable} antialiased`}>
        <ThemeProvider>
          <AccentProvider defaultAccent="green" persist={false}>
            <AppShell>{children}</AppShell>
          </AccentProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
