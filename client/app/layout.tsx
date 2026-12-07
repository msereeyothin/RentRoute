import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AuthHydrator from "@/components/AuthHydrator";
import NavBar from "@/components/NavBar";
import Footer from "@/components/Footer";
import PrivacyBanner from "@/components/PrivacyBanner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "RentRoute",
  description:
    "Compare apartments by total weekly commute across all your regular destinations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        <AuthHydrator />
        <NavBar />
        <div className="flex flex-1 flex-col">{children}</div>
        <Footer />
        <PrivacyBanner />
      </body>
    </html>
  );
}
