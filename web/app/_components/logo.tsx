import Image from "next/image";
import logo from "../../public/loom_landing_logo.png";

/** The Loom mark (the favicon glyph), painted in the current text color. */
export function LoomMark({ size = 16, className = "" }: { size?: number; className?: string }) {
  const mask = "url(/icon-light.png) center / contain no-repeat";
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ width: size, height: size, mask, WebkitMask: mask }}
    />
  );
}

/** The Loom wordmark. The artwork is black, so it's inverted in dark mode. */
export function Logo({
  height = 22,
  priority = false,
  className = "",
}: {
  height?: number;
  priority?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={logo}
      alt="Loom"
      priority={priority}
      style={{ height, width: "auto" }}
      className={`dark:invert ${className}`}
    />
  );
}
