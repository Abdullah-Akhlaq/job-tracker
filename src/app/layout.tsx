import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import "./globals.css";

const font = Schibsted_Grotesk({ variable: "--font-app", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Job Tracker",
  description: "Track job applications, compare them with your CV and draft cover letters.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${font.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
