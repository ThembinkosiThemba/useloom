// Google's Material Symbols, loaded from Google Fonts with only the icons listed here.
// Add a name to ICONS before using it: the font is subset to this list.
const ICONS = [
  "account_tree",
  "arrow_forward",
  "auto_awesome",
  "bolt",
  "check",
  "check_circle",
  "chevron_right",
  "code",
  "content_copy",
  "dark_mode",
  "database",
  "description",
  "desktop_windows",
  "do_not_disturb_on",
  "folder",
  "folder_open",
  "forum",
  "history",
  "hub",
  "light_mode",
  "lock_person",
  "menu_book",
  "neurology",
  "open_in_new",
  "package_2",
  "rocket_launch",
  "side_navigation",
  "smart_toy",
  "terminal",
  "thumb_up",
  "verified_user",
  "view_sidebar",
  "web_asset",
  "widgets",
] as const;

export type IconName = (typeof ICONS)[number];

// Google Fonts requires icon_names in alphabetical order.
export const ICON_FONT_URL =
  "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..24,400..500,0..1,0" +
  `&icon_names=${[...ICONS].sort().join(",")}&display=block`;

export function Icon({
  name,
  size = 20,
  filled = false,
  className = "",
}: {
  name: IconName;
  size?: number;
  filled?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`material-symbols-rounded icon ${className}`}
      style={{
        fontSize: size,
        width: size,
        height: size,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'opsz' ${size <= 20 ? 20 : 24}`,
      }}
    >
      {name}
    </span>
  );
}
