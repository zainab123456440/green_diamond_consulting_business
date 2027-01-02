import type { Metadata } from "next";
import AuthGate from "../components/auth-gate";
import "./globals.css";
import "./workspace-theme.css";

export const metadata: Metadata = {
  title: "Green Diamond",
  description: "Separate Marketing, Executive, and Operation One product modules.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
