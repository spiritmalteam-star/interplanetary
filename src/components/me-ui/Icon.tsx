import * as React from "react";
import { ME_ICON_PATHS, type MeIconName } from "./icons";

/* THE KIT'S OWN LIGHT — one icon primitive for the Quiet Intelligence
   presentation. Inline currentColor paths taken verbatim from the kit's
   03-assets/icons (24px grid). Visible size 20–22px by contract; the
   parent control owes the 44px interaction target and the accessible
   name (§3: icon-only controls need labels). */

export function MeIcon({
  name,
  size = 22,
  className,
}: {
  name: MeIconName;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`me-icon${className ? ` ${className}` : ""}`}
      style={{ width: size, height: size, flex: `0 0 ${size}px` }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        width="100%"
        height="100%"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.55}
        strokeLinecap="round"
        strokeLinejoin="round"
        focusable="false"
      >
        <g dangerouslySetInnerHTML={{ __html: ME_ICON_PATHS[name] }} />
      </svg>
    </span>
  );
}
