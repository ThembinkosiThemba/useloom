import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Loom example",
  description: "Two Loom agents, one on Anthropic and one on Google.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
