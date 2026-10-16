// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { UIMessage } from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { AgentInline, AgentPanel, AgentTrigger, AgentWidget } from "../src/ui/index";

let posts: any[];

/** A fake agent endpoint: saved threads by id, a thread list, and a short text reply to every post. */
function serve(threads: Record<string, UIMessage[]> = {}, listed: unknown[] = []) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        posts.push(body);
        const sent = body.message ?? body.messages.at(-1);
        // A user message gets a text reply; an approval continuation completes the approved call,
        // as a real agent does (otherwise useChat would keep resending the approval).
        const chunks =
          sent.role === "user"
            ? [
                { type: "start", messageId: "reply" },
                { type: "text-start", id: "t" },
                { type: "text-delta", id: "t", delta: "Order **A-1001** has shipped." },
                { type: "text-end", id: "t" },
                { type: "finish" },
              ]
            : [
                { type: "start", messageId: sent.id },
                { type: "tool-output-available", toolCallId: "call-1", output: { refunded: "42" } },
                { type: "finish" },
              ];
        const sse = [...chunks.map((c) => JSON.stringify(c)), "[DONE]"].map((c) => `data: ${c}\n\n`).join("");
        return new Response(sse, {
          headers: { "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
        });
      }
      if (url.searchParams.has("threads")) return Response.json({ threads: listed });
      return Response.json({ messages: threads[url.searchParams.get("threadId") ?? ""] ?? [] });
    }),
  );
}

beforeEach(() => {
  posts = [];
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const user = (id: string, text: string): UIMessage => ({ id, role: "user", parts: [{ type: "text", text }] });

describe("AgentInline", () => {
  it("sends a message and renders the reply as Markdown, with Loom's styles in <head>", async () => {
    serve();
    render(<AgentInline agent="support" suggestions={["Where is my order?"]} />);

    fireEvent.click(await screen.findByRole("button", { name: "Where is my order?" }));

    const strong = await screen.findByText("A-1001");
    expect(strong.closest("[data-streamdown=\"strong\"]")).toBeTruthy();
    expect(posts[0].messages ?? [posts[0].message]).toHaveLength(1);
    await waitFor(() => expect(document.head.querySelector("style")?.textContent).toContain(".loom-chat"));
  });

  it("asks before running a tool and posts the answer", async () => {
    localStorage.setItem("loom:thread:support", "thread-a");
    const waiting = {
      id: "a1",
      role: "assistant",
      parts: [
        {
          type: "tool-refund",
          toolCallId: "call-1",
          state: "approval-requested",
          input: { orderId: "42" },
          approval: { id: "approval-1" },
        },
      ],
    } as unknown as UIMessage;
    serve({ "thread-a": [user("u1", "Refund 42"), waiting] });
    render(<AgentInline agent="support" />);

    expect(await screen.findByText("Refund")).toBeTruthy();
    // The message box waits until the request is answered.
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(posts).toHaveLength(1));
    const answered = (posts[0].message ?? posts[0].messages.at(-1)).parts[0];
    expect(answered.approval).toMatchObject({ id: "approval-1", approved: true });
  });

  it("opens a past chat from the history view", async () => {
    serve({ "thread-b": [user("u1", "Old question")] }, [{ id: "thread-b", title: "Old question", updatedAt: 1 }]);
    render(<AgentInline agent="support" />);

    fireEvent.click(screen.getByRole("button", { name: "Past chats" }));
    fireEvent.click(await screen.findByRole("button", { name: "Old question" }));
    expect(await screen.findByText("Old question")).toBeTruthy();
    expect(screen.getByRole("textbox")).toBeTruthy();
  });
});

describe("AgentWidget", () => {
  it("opens from the launcher, focuses the message box, and closes on Escape", async () => {
    serve();
    render(<AgentWidget agent="support" />);

    const dialog = screen.getByRole("dialog", { hidden: true });
    expect(dialog.hidden).toBe(true);

    const launcher = screen.getByRole("button", { name: "Open assistant" });
    fireEvent.click(launcher);
    expect(dialog.hidden).toBe(false);
    await waitFor(() => expect(document.activeElement?.tagName).toBe("TEXTAREA"));

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(dialog.hidden).toBe(true);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Open assistant" })));
  });
});

describe("AgentPanel", () => {
  it("toggles with its shortcut and closes from the header", async () => {
    serve();
    const { container } = render(<AgentPanel agent="support" shortcut="ctrl+k" />);
    const panel = container.querySelector("aside")!;
    expect(panel.dataset.open).toBe("false");

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }));
    });
    expect(panel.dataset.open).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(panel.dataset.open).toBe("false");
  });

  it("pads the page in push mode while open", () => {
    serve();
    render(<AgentPanel agent="support" mode="push" width={360} defaultOpen />);
    expect(document.documentElement.dataset.loomPush).toBe("right");
    expect(document.documentElement.style.getPropertyValue("--loom-push")).toBe("360px");
  });
});

describe("AgentTrigger", () => {
  it("opens a panel from anywhere, e.g. the navigation, with no launcher", async () => {
    serve();
    const { container } = render(
      <>
        <nav>
          <AgentTrigger agent="support">Ask support</AgentTrigger>
        </nav>
        <AgentPanel agent="support" launcher={false} />
      </>,
    );
    const panel = container.querySelector("aside")!;
    expect(screen.queryByRole("button", { name: "Open assistant" })).toBeNull();

    const trigger = screen.getByRole("button", { name: "Ask support" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(trigger);
    expect(panel.dataset.open).toBe("true");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(panel.dataset.open).toBe("false");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("opens a widget by its id, and an icon-only trigger has a label", () => {
    serve();
    render(
      <>
        <AgentTrigger agent="help" />
        <AgentWidget id="help" agent="support" launcher={false} position="top-right" />
      </>,
    );
    const dialog = screen.getByRole("dialog", { hidden: true });
    fireEvent.click(screen.getByRole("button", { name: "Open assistant" }));
    expect(dialog.hidden).toBe(false);
    expect(dialog.dataset.position).toBe("top-right");
  });

  it("tells a controlled panel what the trigger asks for", () => {
    serve();
    const changes: boolean[] = [];
    function Controlled() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <AgentTrigger agent="support">Ask</AgentTrigger>
          <AgentPanel
            agent="support"
            open={open}
            onOpenChange={(next) => {
              changes.push(next);
              setOpen(next);
            }}
          />
        </>
      );
    }
    const { container } = render(<Controlled />);
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(changes).toEqual([true]);
    expect(container.querySelector("aside")!.dataset.open).toBe("true");
  });

  it("uses Loom's terminal mark on the launcher by default", () => {
    serve();
    render(<AgentWidget agent="support" />);
    const svg = screen.getByRole("button", { name: "Open assistant" }).querySelector("svg")!;
    expect(svg.querySelector("rect")).not.toBeNull();
  });

  it("shows the panel's icon on its triggers, unless a trigger has its own", async () => {
    serve();
    render(
      <>
        <AgentTrigger agent="support">Ask</AgentTrigger>
        <AgentTrigger agent="support" icon={<i data-testid="own" />}>
          Help
        </AgentTrigger>
        <AgentPanel agent="support" launcher={false} icon={<i data-testid="brand" />} />
      </>,
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "Ask" }).querySelector('[data-testid="brand"]')).not.toBeNull());
    expect(screen.getByRole("button", { name: "Help" }).querySelector('[data-testid="own"]')).not.toBeNull();
  });
});
