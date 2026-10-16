---
"useloom": minor
---

A new composer for the layouts, with voice, attachments, @ mentions and / commands, all configured on the agent.

- The message box is a rounded input with attach, mic, and an arrow-up send button that turns into stop while a reply streams.
- `mentions: { search, resolve }` on the agent: "@" suggests things from your app, searched on the server with the caller. `resolve` gives the model each mention's context.
- `commands: { name: { description, prompt } }` on the agent: "/" lists them, and each one becomes the prompt the model gets (a prompt function can do server work first). `/new` is built in, and the layouts' `onCommand` handles commands in the browser.
- Attachments are on by default (images, PDF, text, 10 MB): pick, paste or drop. `attachments: { accept, maxBytes }` or `false` on the agent. The server checks every file and only takes inline files.
- Voice: the mic uses the browser's dictation, or the agent's `transcription` model when one is set.
- `useAgent` adds `send({ text, files, mentions, command })`, `searchMentions`, `transcribe`, and `composer` (with `composer: true`). New endpoints: `GET ?config`, `GET ?mentions=`, `POST ?transcribe`.
- Fixes from browser testing: on phones the widget's launcher no longer covers the send button, and the message box has a lighter focus style.
- Openers: `<AgentTrigger agent="...">` and `useAgentOpener(id)` open a panel or widget from anywhere (navigation, toolbars); `launcher={false}` hides Loom's floating button on both. The widget can sit in a top corner.
- The launcher uses an agent icon instead of a chat bubble (`AgentIcon`, exported); `icon` replaces it.
- No more console errors for normal answers: without `auth` or a store, `GET ?threads` answers `{ threads: null }`, and without a store `GET ?threadId=` answers `{ messages: [], stored: false }`.
- Loom's styles now sit in `@layer components.loom`, between a reset and utility classes: Tailwind utility classes on Loom's components win, as well as any plain CSS.
- The panel takes focus when it opens, so Escape closes it right away; a suggestion that starts with "/" runs the command.
