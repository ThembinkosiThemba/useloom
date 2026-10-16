// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentInline } from "../src/ui/index";

let posts: any[];
let requests: string[];

const config = {
  commands: [
    { name: "summarize", description: "Summarize this chat" },
    { name: "refund", description: "Start a refund" },
  ],
  mentions: true,
  transcription: false,
  attachments: { accept: ["image/*", "application/pdf"], maxBytes: 1024 },
};

function serve() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      requests.push(`${init?.method ?? "GET"} ${url.search}`);
      if (init?.method === "POST") {
        posts.push(JSON.parse(String(init.body)));
        const sse = ['{"type":"start","messageId":"r"}', '{"type":"finish"}', "[DONE]"].map((c) => `data: ${c}\n\n`).join("");
        return new Response(sse, { headers: { "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" } });
      }
      if (url.searchParams.has("config")) return Response.json(config);
      if (url.searchParams.has("mentions")) {
        const q = (url.searchParams.get("mentions") ?? "").toUpperCase();
        const all = [
          { id: "A-1001", label: "A-1001", description: "Walnut desk lamp", type: "order" },
          { id: "A-1002", label: "A-1002", description: "Linen throw", type: "order" },
        ];
        return Response.json({ mentions: all.filter((m) => m.id.includes(q)) });
      }
      if (url.searchParams.has("threads")) return Response.json({ threads: [] });
      return Response.json({ messages: [] });
    }),
  );
}

beforeEach(() => {
  posts = [];
  requests = [];
  localStorage.clear();
  serve();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const input = () => screen.getByRole("textbox") as HTMLTextAreaElement;
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const key = (k: string) => fireEvent.keyDown(input(), { key: k });
const sentMessage = () => posts.at(-1).message ?? posts.at(-1).messages.at(-1);

async function ready() {
  render(<AgentInline agent="support" />);
  await waitFor(() => expect(requests.some((r) => r.includes("config"))).toBe(true));
  // Let the config answer land.
  await act(async () => {});
}

describe("/ commands", () => {
  it("lists the built-in /new and the agent's commands, filters, and sends the chosen one", async () => {
    await ready();
    type("/");
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      expect.stringContaining("/new"),
      expect.stringContaining("/summarize"),
      expect.stringContaining("/refund"),
    ]);

    type("/re");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    key("Enter");
    expect(input().value).toBe("/refund ");

    type("/refund A-1001");
    key("Enter");
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(sentMessage().parts).toEqual([
      { type: "text", text: "/refund A-1001" },
      { type: "data-command", data: { name: "refund", args: "A-1001" } },
    ]);
  });

  it("starts a new chat with /new, without sending anything", async () => {
    await ready();
    const before = localStorage.getItem("loom:thread:support");
    type("/new");
    key("Enter"); // picks /new from the menu
    await waitFor(() => expect(localStorage.getItem("loom:thread:support")).not.toBe(before));
    expect(posts).toHaveLength(0);
    expect(input().value).toBe("");
  });

  it("lets the app handle a command in the browser", async () => {
    const onCommand = vi.fn((name: string) => name === "docs");
    render(<AgentInline agent="support" onCommand={onCommand} />);
    type("/docs billing");
    key("Escape");
    key("Enter");
    expect(onCommand).toHaveBeenCalledWith("docs", "billing");
    expect(posts).toHaveLength(0);
  });
});

describe("@ mentions", () => {
  it("searches the agent, inserts the mention, and sends it with the message", async () => {
    await ready();
    type("Where is @a-100");
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(2));
    expect(requests.some((r) => r.includes("mentions=a-100"))).toBe(true);

    key("ArrowDown");
    key("Enter");
    expect(input().value).toBe("Where is @A-1002 ");

    type("Where is @A-1002 now?");
    key("Enter");
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(sentMessage().parts).toEqual([
      { type: "text", text: "Where is @A-1002 now?" },
      { type: "data-mention", data: { id: "A-1002", label: "A-1002", description: "Linen throw", type: "order" } },
    ]);
  });
});

describe("attachments", () => {
  const pick = (file: File) => {
    const picker = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(picker, { target: { files: [file] } });
  };

  it("attaches, removes and sends files", async () => {
    await ready();
    expect((document.querySelector('input[type="file"]') as HTMLInputElement).accept).toBe("image/*,application/pdf");

    pick(new File(["hi"], "shot.png", { type: "image/png" }));
    expect(await screen.findByText("shot.png")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove: shot.png" }));
    expect(screen.queryByText("shot.png")).toBeNull();

    pick(new File(["%PDF"], "invoice.pdf", { type: "application/pdf" }));
    await screen.findByText("invoice.pdf");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(sentMessage().parts[0]).toMatchObject({ type: "file", mediaType: "application/pdf", filename: "invoice.pdf" });
    expect(sentMessage().parts[0].url).toMatch(/^data:application\/pdf;base64,/);
  });

  it("refuses files the agent does not take, or that are too large", async () => {
    await ready();
    pick(new File(["x"], "notes.zip", { type: "application/zip" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/notes\.zip can't be attached/);
    pick(new File([new Uint8Array(2048)], "huge.png", { type: "image/png" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/huge\.png is too large/);
    expect(screen.queryByText("huge.png")).toBeNull();
  });
});

describe("voice", () => {
  it("shows the mic only where dictation is available", async () => {
    await ready();
    expect(screen.queryByRole("button", { name: "Voice input" })).toBeNull();
    cleanup();

    vi.stubGlobal("webkitSpeechRecognition", class {});
    await ready();
    expect(await screen.findByRole("button", { name: "Voice input" })).toBeTruthy();
  });
});
