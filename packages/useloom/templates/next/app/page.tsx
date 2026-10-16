export default function Page() {
  return (
    <main>
      <h1>My Loom app</h1>
      <p>
        Your assistant lives in the panel on the right. Press <kbd>⌘K</kbd> or <kbd>Ctrl K</kbd> to show or hide
        it.
      </p>
      <ul>
        <li>
          <code>agents/assistant</code> is the agent: its instructions, model and tools.
        </li>
        <li>
          <code>app/layout.tsx</code> places it. Swap <code>AgentPanel</code> for <code>AgentWidget</code> (a
          floating chat) or <code>AgentInline</code> (inside a page).
        </li>
      </ul>
    </main>
  );
}
