import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CarePlus — Diagnostic care, without the waiting-room guesswork",
  description:
    "CarePlus Diagnostic Centre, Dhanmondi Dhaka and Chattogram. Book a doctor, check the live queue, and get test reports the moment they are ready.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className={`${inter.className} min-h-full bg-page text-body antialiased`}>
        {children}
      </body>
    </html>
  );
}
