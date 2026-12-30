import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Green Diamond",
  description: "Marketing and Executive review pilots with an Operation One placeholder.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
