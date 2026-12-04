"use client";

import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { useBookBridge, type BookStage } from "@/lib/mirror/book-bridge";
import { WORKSPACES, frameDraft, stageArt } from "@/lib/mirror/crystal-workspaces";

/* THE STAGE RAIL — the fragment's working stages, on the kit's crystal
   frames. Choosing a stage frames the next question in that discipline
   and hands it to the composer to read and send; the conversation below
   is the same one. Crystal off removes the art, never the stages. */

let flip = false;

export default function WorkspaceRail({ fragmentId, accent, crystal }: { fragmentId: string; accent: string; crystal: boolean }) {
  const t = useT();
  const ws = WORKSPACES[fragmentId];
  const bridged = useBookBridge((b) => b.actions);
  if (!ws) return null;
  const pick = (starter: string) => {
    /* the landing's whisper line takes a seed once; read what the visitor
       has already typed so their words are framed, never lost. A seed
       equal to the last one is ignored by the line, so it alternates a
       trailing space. */
    const box = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(
      '[data-testid="portal-lens"] textarea, [data-testid="portal-lens"] input[type=text]'
    );
    const framed = frameDraft(t(starter), box?.value ?? "");
    flip = !flip;
    useMirror.getState().seedFloor(flip ? framed : framed + " ");
    window.setTimeout(() => {
      const el = document.querySelector<HTMLTextAreaElement | HTMLInputElement>(
        '[data-testid="portal-lens"] textarea, [data-testid="portal-lens"] input[type=text]'
      );
      el?.focus();
      if (el) el.setSelectionRange(el.value.length, el.value.length);
    }, 60);
  };
  return (
    <nav
      data-testid="workspace-rail"
      data-crystal={crystal ? "on" : "off"}
      aria-label={t("Working stages")}
      className={`ws-rail absolute inset-x-1.5 z-[6] ${ws.place === "bottom" ? "bottom-2" : "top-12 lg:top-11"}`}
      style={{ ["--ws-accent" as string]: accent }}
    >
      <ol className="ws-rail__list">
        {ws.stages.map((s) => (
          <li key={s.file}>
            <button
              type="button"
              data-testid="workspace-stage"
              className="ws-stage"
              {...(ws.bridge && !bridged[s.key as BookStage] ? { "aria-disabled": true, "data-unavailable": "true", title: t("Not available here right now") } : {})}
              onClick={() => {
                if (!ws.bridge) return pick(s.starter);
                bridged[s.key as BookStage]?.();
              }}
            >
              {crystal && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={stageArt(ws.kit, s.file, "frame")} alt="" aria-hidden="true" draggable={false} loading="lazy" className="ws-stage__frame" />
              )}
              {crystal && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={stageArt(ws.kit, s.file, "icon")} alt="" aria-hidden="true" draggable={false} loading="lazy" className="ws-stage__icon" />
              )}
              <span className="ws-stage__label">{t(s.label)}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
