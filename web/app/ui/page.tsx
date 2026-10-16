import type { Metadata } from "next";
import { AgentTrigger } from "useloom/ui";
import { SiteHeader } from "../_components/site-header";
import { Showcase } from "./showcase";

export const metadata: Metadata = {
  title: "Loom UI — put the agent in your product",
  description:
    "A docked panel, a floating window, or inline: Loom's layouts put an agent where your users work, with commands, mentions, attachments, voice and approvals built in.",
};

export default function UIPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader>
        {/* The agent's opener, in the site's own navigation. */}
        <AgentTrigger agent="ask" className="loom-nav-trigger">
          Ask Loom
        </AgentTrigger>
      </SiteHeader>
      <Showcase />
    </div>
  );
}
