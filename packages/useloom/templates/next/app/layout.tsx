import type { Metadata } from "next";
import { AgentPanel } from "useloom/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: "My Loom app",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        {/* The assistant, docked on every page. ⌘K / Ctrl+K toggles it. */}
        <AgentPanel agent="assistant" defaultOpen suggestions={["What time is it in Tokyo?"]} />
      </body>
    </html>
  );
}
