"use client";
import "./universe.css";
import Link from "next/link";
import type { CSSProperties } from "react";
import { useMirror } from "@/lib/mirror-store";
import type { Room } from "@/lib/universe";

/* A WORLD'S FRAME — until its illustrated environment is built, a world shows only its own themed
   field, the two small illustrated controls (Back, Profile) and an honest note. The packages'
   function lists are specifications for the builder; they are never rendered as the interface. */

export function RoomView({ room }: { room: Room }) {
  const openProfile = useMirror((s) => s.openProfilePage);
  const vars = { "--rm-bg": room.theme.background, "--rm-panel": room.theme.panel, "--rm-accent": room.theme.accent, "--rm-trim": room.theme.trim } as CSSProperties;
  return (
    <main className="rm-room" style={vars} data-testid="empty-room" data-fragment={room.id}>
      <Link href="/" className="rm-jewel rm-back" data-testid="fragment-back" aria-label="Back to the Mosaic">
        <img src="/reflectme/controls/back.webp" alt="" aria-hidden="true" draggable={false} />
      </Link>
      <button type="button" className="rm-jewel rm-prof" onClick={() => openProfile()} data-testid="room-profile" aria-label="Profile">
        <img src="/reflectme/controls/profile.webp" alt="" aria-hidden="true" draggable={false} />
      </button>
      <h1 className="rm-room-title">{room.name}</h1>
      <p className="rm-room-note">This world is still being illustrated.</p>
    </main>
  );
}
