import { Icon, type IconName } from "./icon";

/** A framed panel for code and terminal output, with a title bar. */
export function Window({
  title,
  icon = "description",
  actions,
  className = "",
  children,
}: {
  title: React.ReactNode;
  icon?: IconName;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-code ${className}`}>
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-4 font-mono text-xs text-muted">
        <Icon name={icon} size={16} />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {actions}
      </div>
      {children}
    </div>
  );
}
