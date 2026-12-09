"use client";
import { useMirror } from "@/lib/mirror-store";

/* top-right: Profile and the Gathering (founder directive) — native buttons over the supplied glyph art */
export function Corner() {
  const openProfile = useMirror((s) => s.openProfilePage);
  const openGathering = useMirror((s) => s.openGatheringPortal);
  return (
    <div className="rm-corner">
      <button type="button" className="rm-jewel" onClick={() => openGathering()} data-testid="mosaic-gathering" aria-label="The Gathering">
        <img src="/reflectme/controls/gathering.webp" alt="" aria-hidden="true" draggable={false} />
        <span>Gathering</span>
      </button>
      <button type="button" className="rm-jewel" onClick={() => openProfile()} data-testid="mosaic-profile" aria-label="Profile">
        <img src="/reflectme/controls/profile.webp" alt="" aria-hidden="true" draggable={false} />
        <span>Profile</span>
      </button>
    </div>
  );
}
