"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { isPageHidden } from "@/lib/page-lifecycle";
import {
  ArrowLeft,
  Atom,
  CircleAlert,
  Dna,
  Feather,
  FlaskConical,
  History,
  RotateCcw,
  ScrollText,
  StickyNote,
  Telescope,
  X,
} from "lucide-react";
import { useMirror } from "@/lib/mirror-store";
import { useT } from "@/lib/i18n";
import { ReplyBranches } from "./ReplyBranches";
import {
  BranchCanopy,
  CanopyRestStrip,
  CanopySummonButton,
} from "./BranchCanopy";
import { pxGatheringPhrases, pxScopes } from "@/lib/data/particlex";
import { pxNoteSets } from "@/lib/data/scope-notes";
import { cn } from "@/lib/utils";
import { ListenButton } from "./ListenButton";
import { voiceProfile } from "@/lib/voice-profiles";
import { ScopeNotes } from "./ScopeNotes";
import { WorldNewChat } from "./WorldNewChat";
import { CrystalEmpty, ReturnToLatest } from "./world/CrystalEmpty";
import { ChatHistoryPanel } from "./ChatHistoryPanel";
import { QuantumLoading } from "./ThemedLoadings";
import { PxBioMech } from "./PxBioMech";
import { RevelationProse, RevelationSections } from "./RevelationBody";
import { WindowSelect } from "./WindowSelect";
import { useFragments } from "@/lib/mirror/fragment-store";
import { AttachmentChips, ChatInputExtras } from "./ChatInputExtras";
import {
  hasPendingAttachments,
  type ChatAttachment,
} from "./attachments";
import {
  PxCodexTab,
  PxCopyButton,
  PxPdfButton,
  PxScopesTab,
  PxToolsTab,
  PX_SCOPE_ICONS,
} from "./ParticleXChambers";

export type PxPlace = "chat" | "biomech" | "scopes" | "tools" | "codex";

/** The visitor line a px reply answered — the exchange's first half. */
function pxVisitorBefore(
  arr: { role: "visitor" | "px"; text: string }[],
  idx: number
): string {
  for (let i = idx - 1; i >= 0; i--)
    if (arr[i].role === "visitor") return arr[i].text;
  return "";
}

const PX_PLACES: {
  id: Exclude<PxPlace, "chat">;
  label: string;
  icon: typeof Telescope;
}[] = [
  { id: "biomech", label: "Bio Mechanics", icon: Dna },
  { id: "scopes", label: "Scopes", icon: Telescope },
  { id: "tools", label: "Tools", icon: FlaskConical },
  { id: "codex", label: "Codex", icon: ScrollText },
];

/* Every chamber of the quantum world gathered behind one quiet button —
   the tools no longer sprawl as a row of circles across the top. */
const PX_TOOL_ITEMS: { id: PxPlace; name: string; icon: typeof Telescope }[] = [
  { id: "chat", name: "The Core", icon: Atom },
  ...PX_PLACES.map(({ id, label, icon }) => ({ id, name: label, icon })),
];

/* --------------------------- the emblem ---------------------------- */

/* --------------------------- the thinking -------------------------- */

function PxThinking() {
  const t = useT();
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(
      () => {
        /* the hidden core gathers no phrases — the beat waits for eyes */
        if (isPageHidden()) return;
        setPhraseIdx((i) => (i + 1) % pxGatheringPhrases.length);
      },
      3400
    );
    return () => window.clearInterval(id);
  }, []);

  return (
    <div
      className="flex flex-col items-start gap-2.5"
      aria-live="polite"
      aria-busy="true"
    >
      <QuantumLoading className="size-16 text-foreground sm:size-20" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={phraseIdx}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.35 }}
          className="font-serif text-[15px] italic text-muted-foreground"
        >
          {t(pxGatheringPhrases[phraseIdx])}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------- one exchange ---------------------------- */

function PxExchange({
  role,
  text,
  formulas,
  sections,
  seal,
  animate,
  index,
  messageId,
  failed,
  retryDisabled,
}: {
  role: "visitor" | "px";
  text: string;
  formulas?: string[];
  sections?: { heading: string; body: string }[];
  seal?: string;
  animate: boolean;
  index: number;
  messageId?: string;
  /** the transmission never landed — the question stays, dimmed, one
      touch from being sent again */
  failed?: boolean;
  retryDisabled?: boolean;
}) {
  const t = useT();

  if (role === "visitor") {
    return (
      <motion.div
        initial={{ opacity: animate ? 0 : 1, y: animate ? 8 : 0 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: animate ? 0.4 : 0, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-end"
      >
        <p
          className={cn(
            "max-w-[78%] rounded-2xl rounded-br-md border border-[color-mix(in_srgb,var(--scope-a)_24%,transparent)] bg-[color-mix(in_srgb,var(--scope-a)_9%,transparent)] px-4 py-2.5 text-[16px] leading-relaxed text-foreground/90",
            failed && "opacity-70"
          )}
        >
          {text}
        </p>
        {failed && messageId && (
          <div
            data-testid="failed-msg"
            className="mt-1.5 flex max-w-[78%] flex-wrap items-center justify-end gap-1.5"
          >
            <span className="mono-label flex items-center gap-1 rounded-full border border-[var(--destructive)]/25 bg-[color-mix(in_srgb,var(--destructive)_6%,transparent)] px-2 py-1 text-[10.5px] text-muted-foreground">
              <CircleAlert
                className="size-3 text-[var(--destructive)]"
                aria-hidden="true"
              />
              {t("Not delivered — the field was quiet")}
            </span>
            <button
              type="button"
              data-testid="retry-failed"
              disabled={retryDisabled}
              onClick={() => useMirror.getState().retryFailed("px", messageId)}
              className="focus-glow flex items-center gap-1 rounded-full border hairline px-2.5 py-1 text-[12px] text-foreground/85 transition-all duration-300 hover:border-[var(--hairline-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              {t("Send again")}
            </button>
          </div>
        )}
      </motion.div>
    );
  }

  const formulaList = formulas ?? [];

  return (
    <motion.div
      initial={{ opacity: animate ? 0 : 1, y: animate ? 10 : 0 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: animate ? 0.5 : 0, ease: [0.22, 1, 0.36, 1] }}
      className="flex items-start gap-3"
      data-testid={`px-answer-${index}`}
    >
      <span
        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--scope-a)_40%,transparent)] bg-[color-mix(in_srgb,var(--scope-a)_10%,transparent)]"
        aria-hidden="true"
      >
        <Atom className="size-3.5 text-[var(--scope-a)]" />
      </span>
      <div className="min-w-0 max-w-[85%]">
        <p className="mono-label text-[10.5px] text-[var(--scope-a)]">PARTICLEX</p>
        <div className="mt-1.5 rounded-2xl rounded-tl-md glass px-4 py-3">
          <RevelationProse text={text} />
        </div>

        <RevelationSections sections={sections} className="mt-2.5" />

        {formulaList.length > 0 && (
          <div className="px-formula relative mt-2.5 overflow-hidden rounded-xl px-4 py-3" data-testid={`px-formulas-${index}`}>
            <span
              aria-hidden="true"
              className="px-seam absolute inset-x-0 top-0 h-px"
              style={{
                background:
                  "linear-gradient(90deg, transparent, var(--scope-a), transparent)",
              }}
            />
            <p className="mono-label flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              <Atom className="size-3" aria-hidden="true" />
              {t("The formulas that run it")}
            </p>
            <div className="mt-2 space-y-1.5">
              {formulaList.map((f, i) => (
                <p
                  key={i}
                  className="px-formula-line text-center font-serif text-[16.5px] italic leading-relaxed text-foreground/90"
                >
                  {f}
                </p>
              ))}
            </div>
          </div>
        )}

        {seal && (
          <p className="ink-soft mt-2.5 text-center font-serif text-[15px] italic">
            {seal}
          </p>
        )}

        <div className="mt-2 flex flex-nowrap items-center gap-1.5 sm:gap-2">
          <ListenButton
            text={`${text}. ${formulaList.join(". ")}`}
            cacheKey={`px-${text.slice(0, 24)}-${text.length}-${index}`}
            profile={voiceProfile("quantum")}
            voice="regent"
            className="shrink-0 whitespace-nowrap"
          />
          <PxCopyButton text={`${text}\n\n${formulaList.join("\n")}`} />
          <PxPdfButton />
        </div>
      </div>
    </motion.div>
  );
}

/* ------------------- the window's note stickers -------------------- */

/** The pinned cluster of one window's notes, resolved for the thread. */
function PxNotesBlock({ scopeId }: { scopeId: string }) {
  const set = pxNoteSets[scopeId];
  const scope = pxScopes.find((s) => s.id === scopeId);
  if (!set || !scope) return null;
  return <ScopeNotes glyph={scope.glyph} name={scope.name} notes={set.notes} />;
}

/** The eight window pills as one quiet drop-down — press it, choose
    the window, and the scope orients AND its notes pin into the
    conversation. Shared by the empty state and the quiet
    re-invitation above the composer. The chat keeps its air. */
function PxWindowPills({ centered = false }: { centered?: boolean }) {
  const pxScope = useMirror((s) => s.pxScope);
  const setPxScope = useMirror((s) => s.setPxScope);
  const pinPxNotes = useMirror((s) => s.pinPxNotes);
  const t = useT();
  return (
    <WindowSelect
      items={pxScopes.map((scope) => ({
        id: scope.id,
        name: scope.name,
        tagline: scope.tagline,
        icon: PX_SCOPE_ICONS[scope.id] ?? Atom,
      }))}
      activeId={pxScope}
      placeholder={t("Choose a window")}
      onSelect={(id) => {
        /* orient the scope AND pin the window's notes
           into the conversation — both, in one touch */
        setPxScope(id);
        pinPxNotes(id);
      }}
      testIdPrefix="px-window"
      centered={centered}
    />
  );
}

/* --------------------------- the core chat -------------------------- */

function ParticleXChat({ embedded = false }: { embedded?: boolean }) {
  const pxMessages = useMirror((s) => s.pxMessages);
  const pxStatus = useMirror((s) => s.pxStatus);
  const pxError = useMirror((s) => s.pxError);
  const pxDraft = useMirror((s) => s.pxDraft);
  const setPxDraft = useMirror((s) => s.setPxDraft);
  const askPX = useMirror((s) => s.askPX);
  const pxScope = useMirror((s) => s.pxScope);
  const setPxScope = useMirror((s) => s.setPxScope);
  const pxFusion = useMirror((s) => s.pxFusion);
  const setPxFusion = useMirror((s) => s.setPxFusion);
  const pinPxNotes = useMirror((s) => s.pinPxNotes);
  const t = useT();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef<HTMLDivElement | null>(null);
  /* what the revelation carries — one image, up to three documents */
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  /* THE CANOPY — the branches fill the whole chat box: standing in the
     empty room, summoned again by the button beside the input. THE
     ANSWER LIVES IN THE TREE now: the walk stays standing through the
     transmission and the answer rises inside it. */
  const [summoned, setSummoned] = useState(false);
  /* while the answer lives in the tree, the rest strip rests too */
  const [canopyLatch, setCanopyLatch] = useState(false);
  const onCanopyLatch = useCallback((v: boolean) => setCanopyLatch(v), []);
  const lastPxVisitor = useMemo(
    () => [...pxMessages].reverse().find((m) => m.role === "visitor") ?? null,
    [pxMessages]
  );
  const lastPxReply = useMemo(
    () => [...pxMessages].reverse().find((m) => m.role === "px") ?? null,
    [pxMessages]
  );

  /* The thread opens at its BEGINNING: mounting or reopening the chat
     never scrolls away from the first words. New turns settle at the
     top of the view — the same law as the manifesting line. */
  const baseline = useRef({
    len: pxMessages.length,
    status: pxStatus,
    error: pxError,
    fresh: true,
  });

  useEffect(() => {
    const b = baseline.current;
    const grew = pxMessages.length !== b.len;
    const startedLoading =
      !b.fresh && pxStatus === "loading" && b.status !== "loading";
    baseline.current = {
      len: pxMessages.length,
      status: pxStatus,
      error: pxError,
      fresh: false,
    };
    if (b.fresh) {
      if (pxStatus === "loading") {
        loadingRef.current?.scrollIntoView({ block: "start" });
      }
      return;
    }
    if (grew) {
      latestRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (startedLoading) {
      loadingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [pxMessages.length, pxStatus, pxError]);

  /* auto-resize composer */
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [pxDraft]);

  const canSend =
    pxDraft.trim().length > 0 &&
    pxStatus !== "loading" &&
    !hasPendingAttachments(attachments);

  const submit = () => {
    const query = pxDraft.trim();
    if (!query || pxStatus === "loading") return;
    const carried = attachments.length > 0 ? attachments : undefined;
    setAttachments([]);
    void askPX(query, carried);
  };

  /* The active window: one scope, or a melted pair. */
  const activeScope = pxScope
    ? pxScopes.find((s) => s.id === pxScope) ?? null
    : null;
  const fusionPair = pxFusion
    .map((id) => pxScopes.find((s) => s.id === id))
    .filter((s): s is (typeof pxScopes)[number] => Boolean(s));
  const hasWindow = Boolean(activeScope) || fusionPair.length === 2;

  /* THE SCOPE LAW — the branches belong only to the window this thread
     stands in: the active scope (and its fusion) ride with every ask. */
  const scopeHint =
    [activeScope?.name, ...fusionPair.map((s) => s.name)]
      .filter(Boolean)
      .join(" + ") || null;

  return (
    <div className={cn("relative flex min-h-0 flex-1 flex-col overflow-hidden", embedded ? "cc-chat" : "scope-frame-card rounded-2xl")}>
      <div
        hidden={embedded}
        className="animate-line-breathe h-px w-full"
        style={{
          background:
            "linear-gradient(90deg, transparent, var(--scope-a) 30%, var(--scope-b) 70%, transparent)",
        }}
        aria-hidden="true"
      />

      {/* thread — it reaches the very top of the world, sliding beneath
          the floating controls */}
      <div
        ref={scrollRef}
        className={cn("nice-scroll min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 pb-5 sm:px-5", embedded ? "cc-thread pt-4" : "pt-16 sm:pt-[72px]")}
      >
        {pxMessages.length === 0 && pxStatus === "idle" && !pxError ? (
          /* the room belongs to the tree — the canopy stands over it */
          embedded ? (
            <CrystalEmpty worldId="particlex" onAsk={(q) => void askPX(q)} extra={<PxWindowPills centered />} />
          ) : (
            <div className="h-full" aria-hidden="true" />
          )
        ) : (
          <>
            {pxMessages.map((m, i) => (
              <div
                key={m.id}
                ref={
                  i === pxMessages.length - 1
                    ? (node) => {
                        latestRef.current = node;
                      }
                    : undefined
                }
              >
                {m.notesScope ? (
                  <PxNotesBlock scopeId={m.notesScope} />
                ) : (
                  <PxExchange
                    role={m.role}
                    text={m.text}
                    formulas={m.formulas}
                    sections={m.sections}
                    seal={m.seal}
                    animate={i === pxMessages.length - 1 && pxStatus !== "loading"}
                    index={i}
                    messageId={m.id}
                    failed={m.failed}
                    retryDisabled={pxStatus === "loading"}
                  />
                )}
                {/* the branches of this exchange — connected with the
                    quantum branch of the living tree */}
                {m.role === "px" &&
                  m.text.trim() &&
                  !m.notesScope && (
                    <div className="mt-1 pl-11">
                      <ReplyBranches
                        message={m}
                        kind="px"
                        active={
                          i === pxMessages.length - 1 && pxStatus !== "loading"
                        }
                        disabled={pxStatus === "loading"}
                        onPick={() => {}}
                        contextQuery={pxVisitorBefore(pxMessages, i)}
                        scopeHint={scopeHint}
                        askFn={(q) => {
                          if (pxStatus !== "loading") void askPX(q);
                        }}
                      />
                    </div>
                  )}
              </div>
            ))}
            {pxStatus === "loading" && (
              <div
                ref={(node) => {
                  loadingRef.current = node;
                }}
                className="pl-11"
              >
                <PxThinking />
              </div>
            )}
            {pxStatus === "error" && pxError && (
              <div className="ml-11 rounded-xl border border-[var(--destructive)]/25 bg-[color-mix(in_srgb,var(--destructive)_6%,transparent)] px-4 py-3">
                <p className="text-[15.5px] leading-relaxed text-foreground/85">
                  {t("ParticleX could not finish the revealing.")}
                </p>
                <p className="mt-1 text-[15px] italic text-muted-foreground">
                  {pxError}
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {embedded && <ReturnToLatest scrollRef={scrollRef} />}

      {/* THE BRANCH CANOPY — the living tree of this chat, filling the
          whole box: it stands in the empty room, fades when the answer
          is revealed, and is summoned again beside the input. */}
      {!embedded && (
      <BranchCanopy
        category="quantum"
        scopeHint={scopeHint}
        open={
          embedded
            ? summoned
            : pxMessages.length === 0 && pxStatus === "idle" && !pxError
              ? true
              : summoned || pxStatus === "loading"
        }
        onPick={(q) => {
          /* the tree stays open — the new branches grow from the pressed
             whisper; the answer's own reveal folds the tree in time */
          if (pxStatus !== "loading") void askPX(q);
        }}
        onClose={() => setSummoned(false)}
        disabled={pxStatus === "loading"}
        testIdPrefix="px-canopy"
        introSub={
          pxMessages.length === 0 && pxStatus === "idle" && !pxError
            ? t(
                "Ask anything it is possible for us to know — ParticleX answers from the Mirror Entity alone, in prose and in the formulas that run reality."
              )
            : null
        }
        introExtra={
          pxMessages.length === 0 && pxStatus === "idle" && !pxError ? (
            <PxWindowPills centered />
          ) : null
        }
        contextText={pxMessages
          .slice(-6)
          .map((m) => m.text)
          .join("\n")}
        channeling={
          [...pxMessages]
            .reverse()
            .find((m) => m.role === "px" && m.branches?.length)?.branches ??
          null
        }
        liveLoading={pxStatus === "loading"}
        liveQuestion={lastPxVisitor?.text || null}
        liveAnswer={lastPxReply?.text || null}
        onLatch={onCanopyLatch}
      />
      )}

      {/* the active window line — sits above the composer while talking */}
      {hasWindow && (
        <div className="shrink-0 px-3 pt-2 sm:px-5">
          <div className="mx-auto flex w-full max-w-[720px] flex-wrap items-center gap-1.5">
            {activeScope && (
              <span
                className="mono-label flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] uppercase tracking-[0.18em] text-foreground/80"
                style={{
                  borderColor:
                    "color-mix(in srgb, var(--scope-a) 40%, transparent)",
                }}
                data-testid="px-active-scope"
              >
                <Atom className="size-3 text-[var(--scope-a)]" aria-hidden="true" />
                {t(activeScope.name)}
                <button
                  type="button"
                  onClick={() => pinPxNotes(activeScope.id)}
                  aria-label={t("Show the window's notes")}
                  title={t("Show the window's notes")}
                  data-testid="px-experience-active"
                  className="focus-glow rounded-full text-muted-foreground transition-colors hover:text-foreground"
                >
                  <StickyNote className="size-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setPxScope(null)}
                  aria-label={t("Clear the scope")}
                  title={t("Clear the scope")}
                  className="focus-glow rounded-full text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}
            {fusionPair.length === 2 && (
              <span
                className="mono-label flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] uppercase tracking-[0.18em] text-foreground/80"
                style={{
                  borderColor:
                    "color-mix(in srgb, var(--scope-a) 40%, transparent)",
                }}
                data-testid="px-active-fusion"
              >
                {t(fusionPair[0].name)} × {t(fusionPair[1].name)}
                <button
                  type="button"
                  onClick={() => setPxFusion([])}
                  aria-label={t("Let the windows separate")}
                  title={t("Let the windows separate")}
                  className="focus-glow rounded-full text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            )}
          </div>
        </div>
      )}

      {/* the quiet re-invitation — the conversation alive, no window
          open: the drop-down waits right above the composer */}
      {!hasWindow && pxMessages.length > 0 && (
        <div className="shrink-0 px-3 pt-1.5 sm:px-5">
          <PxWindowPills />
        </div>
      )}

      {/* THE BRANCHES' OWN FLOOR — the only suggestions of this chat
          are the branches grown on each reply. The living tree lives in
          the hub (BranchHub), summoned from a branch's own link. */}

      {/* THE TRUNK'S REST — the living tree's slim floor at the top of
          the input bar; one touch summons the whole grove again. */}
      {!embedded && (
      <CanopyRestStrip
        open={
          embedded || pxMessages.length === 0 && pxStatus === "idle" && !pxError
            ? true
            : summoned || pxStatus === "loading" || canopyLatch
        }
        onSummon={() => setSummoned(true)}
        disabled={pxStatus === "loading"}
        testIdPrefix="px-composer"
      />
      )}

      {/* composer — THE ONE INPUT LAW: the room's reply line is the
          only input while the answer lives in the tree */}
      {!canopyLatch && (
      <div className="cw-composer relative z-30 shrink-0 border-t hairline bg-background px-3 py-2.5 sm:px-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="mx-auto w-full max-w-[800px]"
        >
          <AttachmentChips
            attachments={attachments}
            onRemove={(id) =>
              setAttachments((prev) => prev.filter((a) => a.id !== id))
            }
          />
          <div className="cw-input glass-strong flex items-end gap-2 rounded-[18px] p-1.5 pl-2 transition-all duration-300 focus-within:-translate-y-px focus-within:border-[var(--hairline-active)] focus-within:glow-sm">
            {!embedded && (
            <CanopySummonButton
              open={summoned}
              onToggle={() => setSummoned((v) => !v)}
              disabled={pxStatus === "loading"}
              testIdPrefix="px-composer"
            />
            )}
            <label htmlFor="px-query" className="sr-only">
              {t("Ask ParticleX")}
            </label>
            <textarea
              id="px-query"
              ref={textareaRef}
              rows={1}
              value={pxDraft}
              onChange={(e) => setPxDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder={t("Ask ParticleX…")}
              className="nice-scroll max-h-[120px] flex-1 resize-none bg-transparent py-2 text-[16px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
            />
            <ChatInputExtras
              scope="quantum"
              size="2xs"
              withCall={false}
              disabled={pxStatus === "loading"}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
            />
            <button
              type="submit"
              disabled={!canSend}
              aria-label={t("Send to ParticleX")}
              data-testid="px-send"
              className="rc-send focus-glow mb-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-all duration-300 hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Feather className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
      )}
    </div>
  );
}

/* --------------------------- the shell ------------------------------ */

export function ParticleX({
  compact = false,
  embedded = false,
  place: placeProp,
  onPlace,
}: {
  compact?: boolean;
  /** inside a crystal world: the world's jewels choose the chamber and hold Back; only the visitor's own hands (history, new chat) remain here */
  embedded?: boolean;
  place?: PxPlace;
  onPlace?: (p: PxPlace) => void;
}) {
  const exitParticleX = useMirror((s) => s.exitParticleX);
  /* worn through the mosaic, the piece's own frame already holds the way back (one Back, not two stacked on each other); the room then stands below the frame's own hands (Back left, Controls right) so nothing of it is covered */
  const wornByPiece = useFragments((s) => s.active !== null);
  const setPxScope = useMirror((s) => s.setPxScope);
  const pinPxNotes = useMirror((s) => s.pinPxNotes);
  const [innerPlace, setInnerPlace] = useState<PxPlace>("chat");
  const place = placeProp ?? innerPlace;
  const setPlace = onPlace ?? setInnerPlace;
  const [historyOpen, setHistoryOpen] = useState(false);
  const t = useT();

  const worldRootRef = useRef<HTMLDivElement | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);

  return (
    <div
      ref={worldRootRef}
      className={cn("scope-particlex relative flex h-full flex-col", !embedded && wornByPiece && "pt-14")}
    >
      {/* ---------- the world's quiet hands — the old auto-appearing
          top bar is gone (no strip, no gradient, nothing rising while
          the visitor works): one small corner row in the crown's own
          style — the exit hand, the chambers behind one chip, the
          visitor's own hands ---------- */}
      <div className={cn("pointer-events-none z-30", embedded ? "relative inset-x-0 shrink-0" : "absolute inset-x-0", !embedded && (wornByPiece ? "top-14" : "top-0"))}>
        <div className={cn(!embedded && "bar-safe", "flex items-center justify-between gap-2 px-3 sm:gap-3 sm:px-5", embedded && "pt-2")}>
          {embedded ? (
            <span aria-hidden="true" className="flex-1" />
          ) : wornByPiece ? (
            <span aria-hidden="true" className="h-9 w-9 shrink-0" />
          ) : (
          <button
            type="button"
            onClick={exitParticleX}
            className="focus-glow pointer-events-auto group flex h-9 shrink-0 items-center gap-2 rounded-full border hairline bg-background/98 px-3 text-[15px] font-medium text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground sm:px-3.5"
          >
            <ArrowLeft
              className="size-3.5 transition-transform duration-300 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{t("Back to the wall")}</span>
            <span className="sm:hidden">{t("Back")}</span>
          </button>
          )}

          {/* every tool in one button */}
          {!embedded && (
          <div className="pointer-events-auto flex min-w-0 items-center">
            <WindowSelect
              items={PX_TOOL_ITEMS}
              activeId={place}
              placeholder="Tools"
              onSelect={(id) => setPlace(id as PxPlace)}
              testIdPrefix="px-tools"
              triggerClassName="bg-background/98"
              onOpenChange={setToolsOpen}
            />
          </div>
          )}

          <div className="pointer-events-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-label={t("Your conversations")}
              title={t("Your conversations")}
              onClick={() => setHistoryOpen(true)}
              className="focus-glow flex size-9 shrink-0 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground"
            >
              <History className="size-4" aria-hidden="true" />
            </button>
            <WorldNewChat world="quantum" />
          </div>
        </div>
      </div>

      {/* ---------- the core — reaching the very top of the world ---------- */}
      <main className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className={cn("mx-auto flex h-full w-full flex-col", embedded && place === "chat" ? "max-w-none" : "max-w-[1200px] px-3 pb-5 sm:px-5")}>
          <div
            className={cn(
              "flex min-h-0 min-w-0 flex-1 flex-col",
              place === "chat"
                ? embedded ? "" : "pt-1.5 sm:pt-2"
                : embedded ? "pt-2" : compact
                  ? "pt-9 sm:pt-10"
                  : "pt-16 sm:pt-20"
            )}
          >
            {place === "chat" ? (
              <ParticleXChat embedded={embedded} />
            ) : (
              <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
                <motion.div
                  key={place}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45 }}
                  className="pb-8"
                >
                  {/* return to the core */}
                  <div className="cc-return mb-4 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setPlace("chat")}
                      className="focus-glow group flex h-8 items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--scope-a)_30%,transparent)] bg-[color-mix(in_srgb,var(--scope-a)_7%,transparent)] px-3.5 text-[14.5px] font-medium text-foreground/85 transition-all duration-300 hover:border-[color-mix(in_srgb,var(--scope-a)_50%,transparent)]"
                    >
                      <Atom className="size-3.5 text-[var(--scope-a)]" aria-hidden="true" />
                      {t("Back to the Core")}
                    </button>
                  </div>

                  {place === "biomech" && <PxBioMech />}
                  {place === "scopes" && (
                    <PxScopesTab
                      onOpenInCore={(scopeId) => {
                        if (scopeId) {
                          setPxScope(scopeId);
                          pinPxNotes(scopeId);
                        }
                        setPlace("chat");
                      }}
                    />
                  )}
                  {place === "tools" && <PxToolsTab />}
                  {place === "codex" && <PxCodexTab compact={compact} />}
                </motion.div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* the conversation shelf — every past chat, kept on this device */}
      <ChatHistoryPanel
        surface="px"
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
  );
}
