---
"useloom": minor
---

Agent layouts in `useloom/ui`: `AgentPanel` (docked to the side of the page), `AgentWidget` (a floating launcher and chat window) and `AgentInline` (fills its container), all built on `AgentChat`.

- Streaming replies, tool calls, approvals, past chats, suggestions, and a stop button, with keyboard shortcuts and focus handling.
- Replies render with Streamdown, an optional peer dependency: install `streamdown` to use `useloom/ui`.
- No CSS import and no Tailwind setup. Styles ship inside the components in a CSS layer (your styles always win), including Streamdown's classes compiled and scoped to the chat. Theme with `--loom-*` variables; light and dark follow the system or a `dark` class.
- `renderTool`, `renderText` and `labels` customize them without ejecting.

`loom create` now starts with an `AgentPanel` in the root layout.
