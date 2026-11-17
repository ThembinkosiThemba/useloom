import { transcribe, type DataUIPart, type TextPart, type TranscriptionModel } from "ai";
import type { LoomUIMessage } from "./agent";
import type { CallerContext } from "./tool";

/** Something the user can @mention: an order, a teammate, a document. */
export interface Mention {
  id: string;
  label: string;
  description?: string;
  /** Your own category, e.g. "order" or "user". The model sees it. */
  type?: string;
}

/** What @ does in the composer. Both functions run on the server with the caller. */
export interface MentionsConfig {
  /** Suggestions for what the user typed after "@". Return a few; Loom shows up to 20. */
  search: (query: string, ctx: CallerContext) => Mention[] | Promise<Mention[]>;
  /**
   * Context the model gets with a mention, e.g. the order's status. Runs for every mention sent,
   * so check here that the caller may see it: the mention itself comes from the client.
   */
  resolve?: (mention: Mention, ctx: CallerContext) => string | undefined | Promise<string | undefined>;
}

/** A / command. Its prompt is what the model gets when the user runs it. */
export interface Command {
  /** Shown in the / menu. */
  description: string;
  /**
   * The instruction for the model. A function gets the text typed after the command and can do
   * any server work first (look something up, call your API) before returning it.
   */
  prompt: string | ((args: string, ctx: CallerContext) => string | Promise<string>);
}

export interface AttachmentsConfig {
  /** Media types the agent takes, e.g. "image/*" or "application/pdf". Default: images, PDF, text. */
  accept?: string[];
  /** Largest file in bytes. Default 10 MB. */
  maxBytes?: number;
}

/** What the composer may show for an agent. Served at `GET ?config`. */
export interface ComposerConfig {
  commands: { name: string; description: string }[];
  mentions: boolean;
  transcription: boolean;
  attachments: Required<AttachmentsConfig> | false;
}

/** Custom parts a Loom message can carry next to its text and files. */
export type LoomDataParts = {
  mention: Mention & { context?: string };
  command: { name: string; args: string; prompt?: string };
};

export interface ComposerOptions {
  mentions?: MentionsConfig;
  commands?: Record<string, Command>;
  transcription?: Exclude<TranscriptionModel, string>;
  attachments?: AttachmentsConfig | false;
}

const COMMAND_NAME = /^[a-z][a-z0-9-]{0,31}$/i;
const DEFAULT_ACCEPT = ["image/*", "application/pdf", "text/*"];
const DEFAULT_MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 10;
const MAX_MENTIONS = 20;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

/** Checks the composer settings when the agent is defined. */
export function checkComposerOptions(options: ComposerOptions) {
  for (const name of Object.keys(options.commands ?? {})) {
    if (!COMMAND_NAME.test(name)) {
      throw new Error(`Loom: "/${name}" is not a valid command name. Use letters, numbers and "-".`);
    }
  }
  if (options.mentions && typeof options.mentions.search !== "function") {
    throw new TypeError("Loom: mentions needs a search(query, ctx) function.");
  }
  if (typeof (options.transcription as unknown) === "string") {
    throw new TypeError("Loom: transcription must be a model instance, e.g. openai.transcription(\"whisper-1\").");
  }
}

export function composerConfig(options: ComposerOptions): ComposerConfig {
  const attachments = attachmentRules(options);
  return {
    commands: Object.entries(options.commands ?? {}).map(([name, c]) => ({ name, description: c.description })),
    mentions: Boolean(options.mentions),
    transcription: Boolean(options.transcription),
    attachments,
  };
}

/** `GET ?mentions=<query>`: the agent's suggestions for what follows "@". */
export async function searchMentions(options: ComposerOptions, query: string, ctx: CallerContext) {
  if (!options.mentions) return Response.json({ error: "This agent has no mentions" }, { status: 404 });
  const found = await options.mentions.search(query.slice(0, 200), ctx);
  return Response.json({ mentions: (Array.isArray(found) ? found : []).slice(0, MAX_MENTIONS).map(cleanMention).filter(Boolean) });
}

/** `POST ?transcribe`: audio in the body, `{ text }` out. */
export async function transcribeAudio(options: ComposerOptions, request: Request) {
  if (!options.transcription) return Response.json({ error: "This agent has no transcription model" }, { status: 404 });
  const audio = new Uint8Array(await request.arrayBuffer());
  if (audio.byteLength === 0) return Response.json({ error: "No audio" }, { status: 400 });
  if (audio.byteLength > MAX_AUDIO_BYTES) return Response.json({ error: "Recording is too long" }, { status: 413 });
  const { text } = await transcribe({ model: options.transcription, audio, abortSignal: request.signal });
  return Response.json({ text });
}

/**
 * Checks a new user message's files, and fills in its command and mentions on the server: the
 * command's prompt and each mention's context are computed here, never taken from the client.
 * Returns a reason string when the message is refused.
 */
export async function prepareUserMessage(
  message: LoomUIMessage,
  options: ComposerOptions,
  ctx: CallerContext,
): Promise<LoomUIMessage | string> {
  const attachments = attachmentRules(options);
  const parts: LoomUIMessage["parts"] = [];
  let files = 0;
  let commands = 0;

  for (const part of message.parts) {
    if (part.type === "file") {
      if (!attachments) return "This agent does not take attachments";
      if (++files > MAX_FILES) return `Attach at most ${MAX_FILES} files`;
      // Inline data only: a URL would have the model provider fetch whatever the client names.
      if (!part.url.startsWith("data:")) return "Attachments must be sent inline";
      if (!accepts(attachments.accept, part.mediaType)) return `Files of type ${part.mediaType} are not accepted`;
      if (dataUrlBytes(part.url) > attachments.maxBytes) {
        return `${part.filename ?? "A file"} is larger than ${Math.round(attachments.maxBytes / 1024 / 1024)} MB`;
      }
      parts.push(part);
    } else if (part.type === "data-command") {
      const data = part.data as Partial<LoomDataParts["command"]>;
      const name = typeof data?.name === "string" ? data.name : "";
      const command = options.commands && Object.hasOwn(options.commands, name) ? options.commands[name] : undefined;
      if (!command) return `Unknown command /${name}`;
      if (++commands > 1) return "Run one command per message";
      const args = typeof data.args === "string" ? data.args.slice(0, 2000) : "";
      const prompt = typeof command.prompt === "string" ? command.prompt : await command.prompt(args, ctx);
      parts.push({ type: "data-command", data: { name, args, prompt } });
    } else if (part.type === "data-mention") {
      if (!options.mentions) return "This agent has no mentions";
      const mention = cleanMention(part.data);
      if (!mention) return "Invalid mention";
      const context = options.mentions.resolve ? await options.mentions.resolve(mention, ctx) : undefined;
      parts.push({ type: "data-mention", data: { ...mention, ...(context ? { context } : {}) } });
    } else if (!part.type.startsWith("data-")) {
      parts.push(part);
    }
  }
  return { ...message, parts };
}

/** For history the client holds (no store): keep its mentions and commands, drop server-only fields. */
export function stripServerFields(message: LoomUIMessage): LoomUIMessage {
  return {
    ...message,
    parts: message.parts.map((part) => {
      if (part.type === "data-command") {
        const { prompt: _prompt, ...data } = part.data;
        return { ...part, data };
      }
      if (part.type === "data-mention") {
        const { context: _context, ...data } = part.data;
        return { ...part, data };
      }
      return part;
    }),
  };
}

/** How the model reads a message's command and mentions. */
export function convertDataPart(part: DataUIPart<LoomDataParts>): TextPart | undefined {
  if (part.type === "data-command") {
    const { name, args, prompt } = part.data;
    const ran = `The user ran the /${name} command${args ? ` with: ${args}` : ""}.`;
    return { type: "text", text: `<command name="${attr(name)}">\n${ran}${prompt ? `\n${prompt}` : ""}\n</command>` };
  }
  if (part.type === "data-mention") {
    const { id, label, type, context } = part.data;
    const tag = `<mention id="${attr(id)}"${type ? ` type="${attr(type)}"` : ""}>${label}</mention>`;
    return { type: "text", text: context ? `${tag}\n${context}` : tag };
  }
  return undefined;
}

function attachmentRules(options: ComposerOptions): Required<AttachmentsConfig> | false {
  if (options.attachments === false) return false;
  return {
    accept: options.attachments?.accept ?? DEFAULT_ACCEPT,
    maxBytes: options.attachments?.maxBytes ?? DEFAULT_MAX_BYTES,
  };
}

function cleanMention(value: unknown): Mention | null {
  const m = value as Partial<Mention> | null;
  if (!m || typeof m.id !== "string" || typeof m.label !== "string" || !m.id || !m.label) return null;
  return {
    id: m.id.slice(0, 200),
    label: m.label.slice(0, 200),
    ...(typeof m.description === "string" ? { description: m.description.slice(0, 300) } : {}),
    ...(typeof m.type === "string" ? { type: m.type.slice(0, 50) } : {}),
  };
}

/** "image/*" matches "image/png"; a top-level type ("image") also matches. */
export function accepts(accept: string[], mediaType: string) {
  const [top] = mediaType.toLowerCase().split("/");
  return accept.some((rule) => {
    const r = rule.toLowerCase();
    return r === mediaType.toLowerCase() || r === `${top}/*` || r === top || r === "*/*";
  });
}

function dataUrlBytes(url: string) {
  const comma = url.indexOf(",");
  const data = url.slice(comma + 1);
  return url.slice(0, comma).endsWith(";base64") ? Math.floor((data.length * 3) / 4) : data.length;
}

function attr(value: string) {
  return value.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);
}
