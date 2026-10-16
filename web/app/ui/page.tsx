import type { Metadata } from "next";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";
import { Showcase } from "./showcase";

export const metadata: Metadata = {
  title: "Loom UI: put the agent in your product",
  description:
    "A docked panel, a floating window, or inline: Loom's layouts put an agent where your users work, with commands, mentions, attachments, voice and approvals built in.",
};

export default function UIPage() {
  return (
    <div className="flex flex-1 flex-col">
      {/* The header's "Ask Loom" is the agent's opener, in the site's own navigation. */}
      <SiteHeader />
      <Showcase />
      <SiteFooter />
    </div>
  );
}
