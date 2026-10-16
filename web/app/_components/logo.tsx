import Image from "next/image";
import logo from "../../public/loom_landing_logo.png";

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
