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

export const metadata: Metadata = {
  metadataBase: new URL("https://gecko.hexly.ai"),
  title: "gecko - Screen Time Dashboard",
  description: "Personal screen time tracking and focus analytics",
  openGraph: {
    title: "gecko - Screen Time Dashboard",
    description: "Personal screen time tracking and focus analytics",
    type: "website",
    // opengraph-image.png in src/app/ is auto-discovered by Next.js
  },
  // icon.png, apple-icon.png, favicon.ico in src/app/ are auto-discovered
  // by Next.js file-based metadata convention — no manual <link> tags needed.
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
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
