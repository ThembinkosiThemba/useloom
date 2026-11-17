/**
 * Loom's UI styles. Everything sits in `@layer components.loom`, between a Tailwind-style reset
 * (`base`) and utility classes (`utilities`): Loom's styles beat a reset, while your utility classes
 * and any unlayered CSS beat Loom's, without `!important`. Theme with `--loom-*` variables set anywhere above the component, e.g. on `:root`.
 */
const light = `
  --_bg: var(--loom-bg, #ffffff);
  --_fg: var(--loom-fg, #0a0a0a);
  --_muted: var(--loom-muted, #6b6b6b);
  --_border: var(--loom-border, #e6e6e6);
  --_surface: var(--loom-surface, #f4f4f5);
  --_accent: var(--loom-accent, #0a0a0a);
  --_accent-fg: var(--loom-accent-fg, #ffffff);
  --_danger: var(--loom-danger, #c62828);
  color-scheme: light;
`;

const dark = `
  --_bg: var(--loom-bg, #111113);
  --_fg: var(--loom-fg, #ededed);
  --_muted: var(--loom-muted, #a1a1a1);
  --_border: var(--loom-border, #2a2a2d);
  --_surface: var(--loom-surface, #1c1c1f);
  --_accent: var(--loom-accent, #ededed);
  --_accent-fg: var(--loom-accent-fg, #0a0a0a);
  --_danger: var(--loom-danger, #ef5350);
  color-scheme: dark;
`;

export const CSS = `
/* The standard layer order (Tailwind's), so it holds whichever stylesheet loads first. */
@layer properties, theme, base, components, utilities;
@layer components.loom.reset, components.loom.theme, components.loom.utilities, components.loom.animations;

/* Tailwind's classes (Streamdown's styling) assume its reset; this is a minimal one, scoped to
   Streamdown's output and placed below its utilities. */
@layer components.loom.reset {
  .loom-markdown *, .loom-markdown ::before, .loom-markdown ::after { margin: 0; padding: 0; border: 0 solid; }
  .loom-markdown :where(h1, h2, h3, h4, h5, h6) { font-size: inherit; font-weight: inherit; }
  .loom-markdown :where(ol, ul, menu) { list-style: none; }
  .loom-markdown :where(a) { color: inherit; text-decoration: inherit; }
  .loom-markdown :where(button, input, select, textarea) { font: inherit; color: inherit; background: transparent; }
  .loom-markdown :where(button) { cursor: pointer; }
  .loom-markdown :where(img, svg, video, canvas) { display: block; vertical-align: middle; }
  .loom-markdown :where(img, video) { max-width: 100%; height: auto; }
  .loom-markdown :where(table) { border-collapse: collapse; text-indent: 0; border-color: inherit; }
  .loom-markdown :where(code, kbd, samp, pre) { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 1em; }
  .loom-markdown :where(hr) { height: 0; color: inherit; border-top-width: 1px; }
}

@layer components.loom {
.loom-root {
  ${light}
  --_radius: var(--loom-radius, 12px);
  --_font: var(--loom-font, inherit);
  --_shadow: var(--loom-shadow, 0 16px 48px rgb(0 0 0 / 0.18));
  --_ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  box-sizing: border-box;
  font-family: var(--_font);
  font-size: 14px;
  line-height: 1.5;
  color: var(--_fg);
}
.loom-root *, .loom-root *::before, .loom-root *::after { box-sizing: inherit; }
@media (prefers-color-scheme: dark) {
  .loom-root[data-theme="system"] { ${dark} }
}
:where(.dark, [data-theme="dark"]) .loom-root[data-theme="system"] { ${dark} }
:where(.light, [data-theme="light"]) .loom-root[data-theme="system"] { ${light} }
.loom-root[data-theme="dark"] { ${dark} }

.loom-chat { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--_bg); }
.loom-header { display: flex; align-items: center; gap: 2px; padding: 10px 10px 10px 14px; border-bottom: 1px solid var(--_border); }
.loom-title { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.loom-icon-button {
  display: inline-grid; place-items: center; width: 30px; height: 30px; padding: 0;
  border: 0; border-radius: 8px; background: transparent; color: var(--_muted); cursor: pointer;
}
.loom-icon-button:hover { background: var(--_surface); color: var(--_fg); }
.loom-root :focus-visible { outline: 2px solid var(--_accent); outline-offset: 1px; }

.loom-messages {
  flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
  display: flex; flex-direction: column; gap: 14px; padding: 16px 14px;
}
.loom-message { max-width: 100%; overflow-wrap: anywhere; }
.loom-message[data-role="user"] {
  align-self: flex-end; max-width: 85%; padding: 8px 12px;
  border-radius: var(--_radius); background: var(--_surface); white-space: pre-wrap;
}

.loom-tool { margin: 6px 0; border: 1px solid var(--_border); border-radius: 10px; font-size: 13px; }
.loom-tool summary { display: flex; align-items: center; gap: 8px; padding: 8px 10px; cursor: pointer; list-style: none; }
.loom-tool summary::-webkit-details-marker { display: none; }
.loom-tool-name { font-weight: 500; }
.loom-tool-state { margin-left: auto; color: var(--_muted); font-size: 12px; }
.loom-tool[data-state="output-error"] .loom-tool-state, .loom-tool[data-state="output-denied"] .loom-tool-state { color: var(--_danger); }
.loom-tool pre {
  margin: 0 10px 10px; padding: 8px; max-height: 200px; overflow: auto;
  border-radius: 6px; background: var(--_surface); font-size: 12px; white-space: pre-wrap;
}
.loom-approval { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 0 10px 10px; }
.loom-approval-text { flex-basis: 100%; color: var(--_muted); }

.loom-button {
  padding: 5px 12px; border: 1px solid var(--_border); border-radius: 8px;
  background: var(--_bg); color: var(--_fg); font: inherit; cursor: pointer;
}
.loom-button:hover { background: var(--_surface); }
.loom-button[data-variant="primary"] { border-color: var(--_accent); background: var(--_accent); color: var(--_accent-fg); }
.loom-button[data-variant="primary"]:hover { opacity: 0.88; }

.loom-empty { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 24px 8px; color: var(--_muted); text-align: center; }
.loom-suggestions { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.loom-suggestion {
  padding: 5px 12px; border: 1px solid var(--_border); border-radius: 999px;
  background: transparent; color: var(--_fg); font: inherit; font-size: 13px; cursor: pointer;
}
.loom-suggestion:hover { background: var(--_surface); }
.loom-status { color: var(--_muted); font-size: 13px; }
.loom-error { display: flex; align-items: center; gap: 8px; color: var(--_danger); font-size: 13px; }
.loom-typing { display: inline-flex; gap: 4px; padding: 6px 0; }
.loom-typing span { width: 6px; height: 6px; border-radius: 50%; background: var(--_muted); animation: loom-blink 1.2s infinite ease-in-out; }
.loom-typing span:nth-child(2) { animation-delay: 0.15s; }
.loom-typing span:nth-child(3) { animation-delay: 0.3s; }
@keyframes loom-blink { 0%, 80%, 100% { opacity: 0.25; } 40% { opacity: 1; } }

.loom-composer { position: relative; padding: 4px 12px 12px; }
.loom-box {
  display: flex; flex-direction: column; gap: 4px; padding: 6px;
  border: 1px solid var(--_border); border-radius: 26px; background: var(--_bg);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.04), 0 6px 20px rgb(0 0 0 / 0.05);
  transition: border-color 150ms, box-shadow 150ms;
}
.loom-box:focus-within {
  border-color: color-mix(in srgb, var(--_fg) 28%, transparent);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.04), 0 6px 20px rgb(0 0 0 / 0.07);
}
.loom-box[data-dragging] { border-style: dashed; border-color: var(--_accent); }
.loom-box[data-disabled] { opacity: 0.7; }
.loom-row { display: flex; align-items: flex-end; gap: 2px; }
.loom-input {
  flex: 1; min-width: 0; min-height: 38px; max-height: 200px; padding: 9px 8px; resize: none; field-sizing: content;
  border: 0; outline: none; background: transparent; color: inherit; font: inherit; line-height: 1.4;
}
.loom-input::placeholder { color: var(--_muted); }
/* The rounded box shows focus for the whole composer; no second outline inside it. */
.loom-root .loom-input:focus-visible { outline: none; }
.loom-round, .loom-send {
  display: grid; place-items: center; flex: none; width: 38px; height: 38px; padding: 0;
  border: 0; border-radius: 999px; cursor: pointer; transition: background-color 150ms, color 150ms, transform 120ms;
}
.loom-round { background: transparent; color: var(--_muted); }
.loom-round:hover:not(:disabled) { background: var(--_surface); color: var(--_fg); }
.loom-round[data-active] { background: var(--_danger); color: #fff; animation: loom-pulse 1.4s ease-in-out infinite; }
.loom-send { background: var(--_accent); color: var(--_accent-fg); }
.loom-send:active:not(:disabled), .loom-round:active:not(:disabled) { transform: scale(0.94); }
.loom-send:disabled { background: var(--_surface); color: var(--_muted); cursor: default; }
.loom-round:disabled { opacity: 0.4; cursor: default; }
@keyframes loom-pulse { 0%, 100% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--_danger) 45%, transparent); } 50% { box-shadow: 0 0 0 6px transparent; } }

.loom-attachments { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 4px 0; }
.loom-chip {
  display: flex; align-items: center; gap: 6px; max-width: 220px; padding: 4px 4px 4px 6px;
  border: 1px solid var(--_border); border-radius: 14px; background: var(--_surface); font-size: 12px;
}
.loom-chip img { width: 32px; height: 32px; border-radius: 9px; object-fit: cover; }
.loom-chip svg { flex: none; color: var(--_muted); }
.loom-chip-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.loom-chip-remove {
  display: grid; place-items: center; flex: none; width: 20px; height: 20px; padding: 0;
  border: 0; border-radius: 999px; background: transparent; color: var(--_muted); cursor: pointer;
}
.loom-chip-remove:hover { background: var(--_border); color: var(--_fg); }

.loom-menu {
  position: absolute; left: 12px; right: 12px; bottom: calc(100% - 2px); z-index: 2;
  max-height: 264px; margin: 0; padding: 6px; overflow-y: auto; list-style: none;
  border: 1px solid var(--_border); border-radius: 18px; background: var(--_bg); box-shadow: var(--_shadow);
  animation: loom-pop 140ms var(--_ease); transform-origin: bottom center;
}
.loom-option { display: flex; flex-direction: column; gap: 1px; padding: 8px 10px; border-radius: 12px; cursor: pointer; }
.loom-option[aria-selected="true"] { background: var(--_surface); }
.loom-option-title { display: flex; align-items: center; gap: 8px; font-weight: 500; }
.loom-option-type { padding: 0 6px; border-radius: 999px; background: var(--_surface); color: var(--_muted); font-size: 11px; font-weight: 400; }
.loom-option[aria-selected="true"] .loom-option-type { background: var(--_bg); }
.loom-option-desc { color: var(--_muted); font-size: 12px; }
.loom-composer-error { padding: 6px 14px 0; color: var(--_danger); font-size: 12px; }

.loom-file-image { display: block; max-width: 220px; max-height: 220px; margin-bottom: 6px; border-radius: 12px; object-fit: cover; }
.loom-file { display: inline-block; margin-bottom: 6px; padding: 4px 10px; border: 1px solid var(--_border); border-radius: 10px; font-size: 12px; }
.loom-message[data-role="user"]:has(.loom-file-image) { display: flex; flex-direction: column; align-items: flex-end; background: transparent; padding: 0; }
.loom-message[data-role="user"]:has(.loom-file-image) > span { padding: 8px 12px; border-radius: var(--_radius); background: var(--_surface); }

.loom-threads { flex: 1; min-height: 0; margin: 0; padding: 8px; overflow-y: auto; list-style: none; }
.loom-thread { display: flex; align-items: center; border-radius: 8px; }
.loom-thread:hover, .loom-thread[aria-current="true"] { background: var(--_surface); }
.loom-thread-open {
  flex: 1; min-width: 0; padding: 8px 10px; border: 0; background: transparent; color: inherit;
  font: inherit; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer;
}
.loom-thread .loom-icon-button { opacity: 0; }
.loom-thread:hover .loom-icon-button, .loom-thread .loom-icon-button:focus-visible { opacity: 1; }
@media (hover: none) { .loom-thread .loom-icon-button { opacity: 1; } }

.loom-inline { height: 100%; border: 1px solid var(--_border); border-radius: var(--_radius); overflow: hidden; }

.loom-launcher {
  position: fixed; bottom: 20px; z-index: 2147483000; display: grid; place-items: center;
  width: 52px; height: 52px; padding: 0; border: 0; border-radius: 999px;
  background: var(--_accent); color: var(--_accent-fg); box-shadow: var(--_shadow); cursor: pointer;
  transition: transform 160ms var(--_ease);
}
.loom-launcher:active { transform: scale(0.96); }
.loom-launcher[data-position="bottom-right"] { right: 20px; }
.loom-launcher[data-position="bottom-left"] { left: 20px; }
.loom-launcher[data-position^="top"] { top: 16px; bottom: auto; }
.loom-launcher[data-position="top-right"] { right: 20px; }
.loom-launcher[data-position="top-left"] { left: 20px; }

/* AgentTrigger: an opener for your own navigation or toolbar. */
.loom-trigger {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 14px 0 12px;
  border: 1px solid var(--_border); border-radius: 999px; background: var(--_bg); color: var(--_fg);
  font: inherit; font-size: 13px; font-weight: 500; line-height: 1; white-space: nowrap; cursor: pointer;
  transition: background-color 150ms, border-color 150ms;
}
.loom-trigger:hover { background: var(--_surface); }
.loom-trigger[aria-expanded="true"] { background: var(--_surface); border-color: color-mix(in srgb, var(--_fg) 25%, transparent); }
.loom-trigger[data-icon-only] { width: 34px; padding: 0; }
/* Icons size to the button, so a panel's larger launcher icon fits when a trigger reuses it. */
.loom-trigger > svg, .loom-trigger > img { flex: none; width: 16px; height: 16px; }

.loom-popover {
  position: fixed; bottom: 84px; z-index: 2147483000; display: flex; flex-direction: column;
  width: min(400px, calc(100vw - 32px)); height: min(640px, calc(100dvh - 112px));
  border: 1px solid var(--_border); border-radius: 16px; background: var(--_bg);
  box-shadow: var(--_shadow); overflow: hidden; transform-origin: bottom right;
  animation: loom-pop 180ms var(--_ease);
}
.loom-popover[data-position="bottom-right"] { right: 20px; }
.loom-popover[data-position="bottom-left"] { left: 20px; transform-origin: bottom left; }
.loom-popover[data-position^="top"] { top: 72px; bottom: auto; height: min(640px, calc(100dvh - 96px)); }
.loom-popover[data-position="top-right"] { right: 20px; transform-origin: top right; }
.loom-popover[data-position="top-left"] { left: 20px; transform-origin: top left; }
.loom-popover[hidden] { display: none; }
@keyframes loom-pop { from { opacity: 0; transform: translateY(8px) scale(0.98); } }
@media (max-width: 480px) {
  .loom-popover, .loom-popover[data-position] { inset: 0; width: 100%; height: 100dvh; border: 0; border-radius: 0; }
  /* Full screen, the window has its own close button; the launcher would cover the send button. */
  .loom-popover:not([hidden]) ~ .loom-launcher { display: none; }
}

.loom-panel {
  position: fixed; top: 0; bottom: 0; z-index: 2147483000; display: flex; flex-direction: column;
  width: min(var(--loom-panel-width, 400px), 100vw); background: var(--_bg); box-shadow: var(--_shadow);
  visibility: hidden; transition: transform 220ms var(--_ease), visibility 220ms;
}
.loom-panel[data-side="right"] { right: 0; border-left: 1px solid var(--_border); transform: translateX(100%); }
.loom-panel[data-side="left"] { left: 0; border-right: 1px solid var(--_border); transform: translateX(-100%); }
/* Visible at once on open, so focus can move into it; on close, hidden after the slide. */
.loom-panel[data-open="true"] { visibility: visible; transform: none; transition: transform 220ms var(--_ease), visibility 0s; }
.loom-panel[data-mode="push"] { box-shadow: none; }
@media (min-width: 641px) {
  html[data-loom-push="right"] body { padding-right: var(--loom-push); transition: padding 220ms var(--_ease); }
  html[data-loom-push="left"] body { padding-left: var(--loom-push); transition: padding 220ms var(--_ease); }
}

@media (prefers-reduced-motion: reduce) {
  .loom-panel, .loom-launcher, html[data-loom-push] body { transition: none; }
  .loom-popover, .loom-menu { animation: none; }
  .loom-round[data-active] { animation: none; }
  .loom-typing span { animation: none; opacity: 0.6; }
}
}
`;
