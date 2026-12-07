import type { Metadata } from "next";
import { Fredoka, Quicksand } from "next/font/google";
import "./globals.css";
import AuthHydrator from "@/components/AuthHydrator";
import NavBar from "@/components/NavBar";
import Footer from "@/components/Footer";
import PrivacyBanner from "@/components/PrivacyBanner";

const quicksand = Quicksand({
  variable: "--font-quicksand",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// Logo only: the RentRoute wordmark.
const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: "700",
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
      className={`${quicksand.variable} ${fredoka.variable} h-full antialiased`}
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
