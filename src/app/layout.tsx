import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";

import { DeveloperFooter } from "@/components/landing/developer-footer";
import { TopNav } from "@/components/landing/top-nav";
import { getLocaleInitScript, LanguageProvider } from "@/lib/i18n";
import { getThemeInitScript, ThemeProvider } from "@/lib/theme";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FeltList — Mood to Verified Playlist",
  description:
    "Describe a mood, moment, or time limit and get a verified playlist of real tracks with 30-second previews.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: getThemeInitScript() }} />
        <script dangerouslySetInnerHTML={{ __html: getLocaleInitScript() }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} flex min-h-dvh flex-col antialiased`}
      >
        <ThemeProvider>
          <LanguageProvider>
            <TopNav />
            {children}
            <DeveloperFooter />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
