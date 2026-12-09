import * as React from "react";

/* THE MIRROR'S CRYSTAL — the kit's transparent vector, worn at welcomes
   and editorial moments only (active chats stay visually quiet, §3).
   States are honest: idle / processing / streaming / complete. The
   breathe animation is the kit's own single quiet loop and it folds
   under prefers-reduced-motion via the shared CSS law. */

export type MeCrystalState = "idle" | "processing" | "streaming" | "complete";

export function MeMirrorCrystal({
  state = "idle",
  alt = "",
  className,
}: {
  state?: MeCrystalState;
  alt?: string;
  className?: string;
}) {
  return (
    <img
      className={`me-crystal${className ? ` ${className}` : ""}`}
      data-state={state}
      src="/reflectme/artwork/mirror-crystal.svg"
      alt={alt}
      draggable={false}
    />
  );
}

/* THE HOUSE MARK — the diamond sigil from the kit's artwork. */
export function MeBrandMark({ size = 30 }: { size?: number }) {
  return (
    <img
      src="/reflectme/artwork/brand-mark.svg"
      alt=""
      width={size}
      height={size}
      draggable={false}
    />
  );
}
