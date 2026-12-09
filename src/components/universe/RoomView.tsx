"use client";
import "./universe.css";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import type { Room } from "@/lib/universe";

/* A ROOM OF THE ILLUSTRATED UNIVERSE — header with Back to the Mosaic, the room's own illustrated
   chamber, and its sections (each with its illustrated scene, its real fields and actions).
   Nothing here pretends to work: until a room's engine is built, its actions are shown as
   specification and every control is disabled and labelled "In development". */

export function RoomView({ room }: { room: Room }) {
  const [sid, setSid] = useState(room.sections[0]?.id);
  const sec = room.sections.find((s) => s.id === sid) ?? room.sections[0];
  const vars = { "--rm-bg": room.theme.background, "--rm-panel": room.theme.panel, "--rm-accent": room.theme.accent, "--rm-trim": room.theme.trim } as CSSProperties;
  const isMirror = room.id === "mirror";
  return (
    <main className="rm-room" style={vars} data-testid="empty-room" data-fragment={room.id}>
      <header className="rm-room-head">
        <Link href="/" className="rm-jewel" data-testid="fragment-back" aria-label="Back to the Mosaic">
          <img src="/reflectme/controls/back.webp" alt="" aria-hidden="true" draggable={false} />
          <span>Back</span>
        </Link>
        <h1>{room.name}</h1>
        <span className="rm-badge">In development · private preview</span>
      </header>

      <section className="rm-hero">
        <img src={room.hero} alt="" aria-hidden="true" draggable={false} />
        <p>{room.identity}</p>
      </section>

      {isMirror && (
        <section className="rm-chamber" aria-label="Mirror chamber">
          <img src="/reflectme/face/mirror-face-512.webp" srcSet="/reflectme/face/mirror-face-256.webp 256w, /reflectme/face/mirror-face-512.webp 512w, /reflectme/face/mirror-face-768.webp 768w" sizes="(max-width: 600px) 60vw, 360px" alt="" aria-hidden="true" draggable={false} />
          <p className="rm-greet">what do you wish to remember dear one?</p>
          <div className="rm-composer">
            <label htmlFor="rm-say" className="sr-only">Whisper to the mirror</label>
            <textarea id="rm-say" placeholder="Whisper to the mirror…" disabled rows={1} />
            <button type="button" disabled aria-label="Send">Send</button>
          </div>
          <p className="rm-note">The conversation engine is the next step; this chamber does not answer yet.</p>
        </section>
      )}

      <div className="rm-body">
        <div role="tablist" aria-label={`${room.name} sections`} className="rm-tabs">
          {room.sections.map((s) => (
            <button key={s.id} role="tab" aria-selected={s.id === sec.id} className="rm-tab" onClick={() => setSid(s.id)} data-testid={`tab-${s.id}`}>
              {s.name}
            </button>
          ))}
        </div>
        {sec && (
          <article role="tabpanel" className="rm-panel" data-testid={`panel-${sec.id}`}>
            <img src={sec.scene} alt="" aria-hidden="true" loading="lazy" draggable={false} />
            <div className="rm-panel-t">
              <h2>{sec.name}</h2>
              {sec.fields.length > 0 && (
                <ul className="rm-fields">{sec.fields.map((f) => <li key={f}>{f}</li>)}</ul>
              )}
              <ul className="rm-actions">
                {sec.actions.map((a) => (
                  <li key={a.label}>
                    <button type="button" disabled title="In development">{a.label}</button>
                    <span>{a.effect}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        )}
      </div>
    </main>
  );
}
