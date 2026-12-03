import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";
import { ToastProvider } from "@/components/toast";
import "./globals.css";


// Geist: the clean geometric sans of modern dashboards; Geist Mono for small data labels
const geist = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "emet",
  description: "emet team dashboard — €28K revenue / €15K profit by June 2027",
  // Opens full-screen from the iPhone home screen (needed there for phone notifications)
  appleWebApp: { capable: true, title: "emet", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#08080a",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  const theme = (await cookies()).get("emet-theme")?.value === "light" ? "light" : "dark";
  return (
    <html
      lang={locale}
      className={`${geist.variable} ${geistMono.variable}`}
      // Light or dark, from the switch in the top bar (cookie "emet-theme"); dark by default
      data-theme={theme}
    >
      <body>
        <NextIntlClientProvider>
          <ToastProvider>{children}</ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
