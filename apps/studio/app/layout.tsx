import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GhostSkill Studio — Zero-LLM-Cost Agent Skills",
  description: "Local-first dashboard for GhostSkill compilation, firewall rules, and savings metrics.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
