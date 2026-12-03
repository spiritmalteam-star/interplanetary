"use client";

import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { WORKSPACES, frameDraft, stageArt } from "@/lib/mirror/crystal-workspaces";

/* THE STAGE RAIL — the fragment's working stages, on the kit's crystal
   frames. Choosing a stage frames the next question in that discipline
   and hands it to the composer to read and send; the conversation below
   is the same one. Crystal off removes the art, never the stages. */

export default function WorkspaceRail({ fragmentId, accent, crystal }: { fragmentId: string; accent: string; crystal: boolean }) {
  const t = useT();
  const ws = WORKSPACES[fragmentId];
  if (!ws) return null;
  const pick = (starter: string) => {
    const m = useMirror.getState();
    const mode = m.activeMode;
    const draft = m.sessions[mode]?.draft ?? "";
    m.setDraft(frameDraft(t(starter), draft));
    m.focusComposer();
  };
  return (
    <nav
      data-testid="workspace-rail"
      data-crystal={crystal ? "on" : "off"}
      aria-label={t("Working stages")}
      className="ws-rail absolute inset-x-1.5 top-12 z-[6] lg:top-11"
      style={{ ["--ws-accent" as string]: accent }}
    >
      <ol className="ws-rail__list">
        {ws.stages.map((s) => (
          <li key={s.file}>
            <button type="button" data-testid="workspace-stage" className="ws-stage" onClick={() => pick(s.starter)}>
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
