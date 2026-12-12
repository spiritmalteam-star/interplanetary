"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { isPageHidden } from "@/lib/page-lifecycle";
import {
  Activity,
  ArrowLeft,
  CircleAlert,
  Compass,
  Feather,
  FlaskConical,
  History,
  Microscope,
  RefreshCw,
  RotateCcw,
  ScrollText,
  StickyNote,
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
import { emGatheringPhrases, emVectors } from "@/lib/data/evolvemed";
import { emNoteSets } from "@/lib/data/scope-notes";
import { cn } from "@/lib/utils";
import {
  blendVisualRequest,
  isVisualIntent,
} from "@/lib/visual-intent";
import { ListenButton } from "./ListenButton";
import { voiceProfile } from "@/lib/voice-profiles";
import { ScopeNotes } from "./ScopeNotes";
import { WorldNewChat } from "./WorldNewChat";
import { CrystalEmpty, ReturnToLatest } from "./world/CrystalEmpty";
import { ChatHistoryPanel } from "./ChatHistoryPanel";
import { WindowSelect } from "./WindowSelect";
import { useFragments } from "@/lib/mirror/fragment-store";
import { AttachmentChips, ChatInputExtras } from "./ChatInputExtras";
import {
  hasPendingAttachments,
  type ChatAttachment,
} from "./attachments";
import { HelixLoading } from "./ThemedLoadings";
import {
  PreparedPromptFallback,
  VisualizationCard,
  VisualizationPending,
} from "./VisualizationCard";
import { RevelationProse, RevelationSections } from "./RevelationBody";
import {
  EM_VECTOR_ICONS,
  EmCodexTab,
  EmCopyButton,
  EmInstrumentsTab,
  EmPdfButton,
  EmVectorsTab,
} from "./EvolveMedChambers";

export type EmPlace = "chat" | "vectors" | "instruments" | "codex";

/** The visitor line an em reply answered — the exchange's first half. */
function emVisitorBefore(
  arr: { role: "visitor" | "em"; text: string }[],
  idx: number
): string {
  for (let i = idx - 1; i >= 0; i--)
    if (arr[i].role === "visitor") return arr[i].text;
  return "";
}

const EM_PLACES: {
  id: Exclude<EmPlace, "chat">;
  label: string;
  icon: typeof Compass;
}[] = [
  { id: "vectors", label: "Vectors", icon: Compass },
  { id: "instruments", label: "Instruments", icon: FlaskConical },
  { id: "codex", label: "Codex", icon: ScrollText },
];

/* Every chamber of the nexus gathered behind one quiet button — the
   tools no longer sprawl as a row of circles across the top. */
const EM_TOOL_ITEMS: { id: EmPlace; name: string; icon: typeof Compass }[] = [
  { id: "chat", name: "The Nexus", icon: Activity },
  ...EM_PLACES.map(({ id, label, icon }) => ({ id, name: label, icon })),
];

/* --------------------------- the emblem ---------------------------- */

/* --------------------------- the thinking -------------------------- */

function EmThinking() {
  const t = useT();
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    const id = window.setInterval(
      () => {
        /* the hidden chamber gathers no phrases — the beat waits for eyes */
        if (isPageHidden()) return;
        setPhraseIdx((i) => (i + 1) % emGatheringPhrases.length);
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
      <HelixLoading className="size-16 text-foreground sm:size-20" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={phraseIdx}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.35 }}
          className="font-serif text-[15px] italic text-muted-foreground"
        >
          {t(emGatheringPhrases[phraseIdx])}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------- one exchange ---------------------------- */

/* ---------- the crystallized image — one visual block per exchange --- */

/** The visualization slot of one nexus exchange: the pending animation,
    the atelier-quiet fallback with one retry, the prepared-prompt
    fallback, or the completed card — the same idiom as the OS line. */
function EmVisualBlock({
  messageId,
  visualRequest,
  accent,
  testIdPrefix,
}: {
  messageId: string;
  visualRequest?: string;
  accent: string;
  testIdPrefix: string;
}) {
  const t = useT();
  const askEMVisual = useMirror((s) => s.askEMVisual);
  const artifact = useMirror(
    (s) => s.emMessages.find((m) => m.id === messageId)?.artifact
  );
  const visual = useMirror(
    (s) => s.emMessages.find((m) => m.id === messageId)?.visual
  );

  if (visual === "pending" && artifact) {
    return (
      <VisualizationCard
        artifact={artifact}
        accent={accent}
        testIdPrefix={testIdPrefix}
        regenerating
      />
    );
  }
  if (visual === "pending") {
    return <VisualizationPending accent={accent} testIdPrefix={testIdPrefix} />;
  }
  if (visual === "error") {
    return (
      <div
        className="glass rounded-2xl border border-[color-mix(in_srgb,var(--hairline)_65%,transparent)] px-4 py-3.5"
        data-testid={`${testIdPrefix}-error`}
      >
        <p className="text-[15px] italic leading-relaxed text-foreground/80">
          {t(
            "The atelier is quiet — the vision could not be composed. Rest a breath, then ask again."
          )}
        </p>
        {visualRequest && (
          <button
            type="button"
            onClick={() => void askEMVisual(visualRequest)}
            data-testid={`${testIdPrefix}-retry`}
            className="focus-glow mt-2.5 flex h-9 items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--scope-a)_35%,transparent)] px-4 text-[14px] text-foreground/90 transition-all duration-300 hover:-translate-y-px"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            {t("Be still and receive")}
          </button>
        )}
      </div>
    );
  }
  if (!artifact) return null;
  if (!artifact.imageUrl && artifact.slides.length === 0) {
    return (
      <PreparedPromptFallback
        artifact={artifact}
        accent={accent}
        testIdPrefix={testIdPrefix}
        onPaint={() =>
          void askEMVisual(visualRequest ?? artifact.subject, undefined, {
            id: messageId,
            request: visualRequest ?? artifact.subject,
            prompt: artifact.prompt,
            subject: artifact.subject,
            mode: artifact.mode,
          })
        }
      />
    );
  }
  return (
    <VisualizationCard
      artifact={artifact}
      accent={accent}
      testIdPrefix={testIdPrefix}
      onRegenerate={() =>
        void askEMVisual(visualRequest ?? artifact.subject, undefined, {
          id: messageId,
          request: visualRequest ?? artifact.subject,
          prompt: artifact.prompt,
          subject: artifact.subject,
          mode: artifact.mode,
        })
      }
    />
  );
}

function EmExchange({
  role,
  text,
  formulas,
  sections,
  seal,
  animate,
  index,
  hasVisual,
  messageId,
  visualRequest,
  failed,
  retryDisabled,
}: {
  role: "visitor" | "em";
  text: string;
  formulas?: string[];
  sections?: { heading: string; body: string }[];
  seal?: string;
  animate: boolean;
  index: number;
  hasVisual?: boolean;
  messageId?: string;
  visualRequest?: string;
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
              onClick={() => useMirror.getState().retryFailed("em", messageId)}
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
      data-testid={`em-answer-${index}`}
    >
      <span
        className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--scope-a)_40%,transparent)] bg-[color-mix(in_srgb,var(--scope-a)_10%,transparent)]"
        aria-hidden="true"
      >
        <Activity className="size-3.5 text-[var(--scope-a)]" />
      </span>
      <div className="min-w-0 max-w-[85%]">
        <p className="mono-label text-[10.5px] text-[var(--scope-a)]">EVOLVE MED</p>
        {hasVisual && messageId ? (
          <div className="mt-1.5">
            {text.trim() && (
              <div className="rounded-2xl rounded-tl-md glass px-4 py-3">
                <RevelationProse text={text} />
              </div>
            )}
            <RevelationSections sections={sections} className="mt-2.5" />
            <EmVisualBlock
              messageId={messageId}
              visualRequest={visualRequest}
              accent="var(--scope-a)"
              testIdPrefix="em-visual"
            />
          </div>
        ) : (
          <>
            <div className="mt-1.5 rounded-2xl rounded-tl-md glass px-4 py-3">
              <RevelationProse text={text} />
            </div>

            <RevelationSections sections={sections} className="mt-2.5" />

            {formulaList.length > 0 && (
              <div className="px-formula relative mt-2.5 overflow-hidden rounded-xl px-4 py-3" data-testid={`em-formulas-${index}`}>
                <span
                  aria-hidden="true"
                  className="px-seam absolute inset-x-0 top-0 h-px"
                  style={{
                    background:
                      "linear-gradient(90deg, transparent, var(--scope-a), transparent)",
                  }}
                />
                <p className="mono-label flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  <Microscope className="size-3" aria-hidden="true" />
                  {t("The mechanisms that run it")}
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
                cacheKey={`em-${text.slice(0, 24)}-${text.length}-${index}`}
                profile={voiceProfile("evolvemed")}
                voice="regent"
                className="shrink-0 whitespace-nowrap"
              />
              <EmCopyButton text={`${text}\n\n${formulaList.join("\n")}`} />
              <EmPdfButton />
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}

/* ------------------- the vector's note stickers --------------------- */

/** The pinned cluster of one vector's notes, resolved for the thread. */
function EmNotesBlock({ vectorId }: { vectorId: string }) {
  const set = emNoteSets[vectorId];
  const vector = emVectors.find((v) => v.id === vectorId);
  if (!set || !vector) return null;
  return (
    <ScopeNotes glyph={vector.glyph} name={vector.name} notes={set.notes} />
  );
}

/** The four vector windows as one quiet drop-down — press it, choose
    the vector, and the directive routes AND the vector's notes pin
    into the conversation. Shared by the empty state and the quiet
    re-invitation above the composer. The chat keeps its air. */
function EmWindowPills({ centered = false }: { centered?: boolean }) {
  const emVector = useMirror((s) => s.emVector);
  const setEmVector = useMirror((s) => s.setEmVector);
  const pinEmNotes = useMirror((s) => s.pinEmNotes);
  const t = useT();
  return (
    <WindowSelect
      items={emVectors.map((vector) => ({
        id: vector.id,
        name: vector.name,
        tagline: vector.tagline,
        icon: EM_VECTOR_ICONS[vector.id] ?? Activity,
      }))}
      activeId={emVector}
      placeholder={t("Choose a vector window")}
      onSelect={(id) => {
        /* route the directive AND pin the vector's
           notes into the conversation — both, in one touch */
        setEmVector(id);
        pinEmNotes(id);
      }}
      testIdPrefix="em-window"
      centered={centered}
    />
  );
}

/* --------------------------- the core chat -------------------------- */

function EvolveMedChat({ embedded = false }: { embedded?: boolean }) {
  const emMessages = useMirror((s) => s.emMessages);
  const emStatus = useMirror((s) => s.emStatus);
  const emError = useMirror((s) => s.emError);
  const emDraft = useMirror((s) => s.emDraft);
  const setEmDraft = useMirror((s) => s.setEmDraft);
  const askEM = useMirror((s) => s.askEM);
  const askEMVisual = useMirror((s) => s.askEMVisual);
  const emVector = useMirror((s) => s.emVector);
  const setEmVector = useMirror((s) => s.setEmVector);
  const emFusion = useMirror((s) => s.emFusion);
  const setEmFusion = useMirror((s) => s.setEmFusion);
  const pinEmNotes = useMirror((s) => s.pinEmNotes);
  const t = useT();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef<HTMLDivElement | null>(null);
  /* THE CANOPY — the branches fill the whole chat box: standing in the
     empty room, summoned again by the button beside the input. THE
     ANSWER LIVES IN THE TREE now: the walk stays standing through the
     transmission and the answer rises inside it. */
  const [summoned, setSummoned] = useState(false);
  /* while the answer lives in the tree, the rest strip rests too */
  const [canopyLatch, setCanopyLatch] = useState(false);
  const onCanopyLatch = useCallback((v: boolean) => setCanopyLatch(v), []);
  const lastEmVisitor = useMemo(
    () => [...emMessages].reverse().find((m) => m.role === "visitor") ?? null,
    [emMessages]
  );
  const lastEmReply = useMemo(
    () => [...emMessages].reverse().find((m) => m.role === "em") ?? null,
    [emMessages]
  );

  /* The thread opens at its BEGINNING: mounting or reopening the chat
     never scrolls away from the first words. New turns settle at the
     top of the view — the same law as the quantum world. */
  const baseline = useRef({
    len: emMessages.length,
    status: emStatus,
    error: emError,
    fresh: true,
  });

  useEffect(() => {
    const b = baseline.current;
    const grew = emMessages.length !== b.len;
    const startedLoading =
      !b.fresh && emStatus === "loading" && b.status !== "loading";
    baseline.current = {
      len: emMessages.length,
      status: emStatus,
      error: emError,
      fresh: false,
    };
    if (b.fresh) {
      if (emStatus === "loading") {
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
  }, [emMessages.length, emStatus, emError]);

  /* auto-resize composer */
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [emDraft]);

  /* what the directive carries — one image, up to three documents */
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);

  const canSend =
    emDraft.trim().length > 0 &&
    emStatus !== "loading" &&
    !hasPendingAttachments(attachments);

  const submit = () => {
    const query = emDraft.trim();
    if (!query || emStatus === "loading") return;
    /* IMAGE CRYSTALLIZATION — an image is asked for by name: the last
       channel (the nexus's most recent revelation) crystallizes at
       once, shaped by the visitor's words; with an empty thread, the
       words themselves crystallize. */
    if (isVisualIntent(query)) {
      const lastReply =
        [...emMessages]
          .reverse()
          .find((m) => m.role === "em" && m.text.trim())?.text ?? "";
      setAttachments([]);
      void askEMVisual(blendVisualRequest(query, lastReply), query);
      return;
    }
    const carried = attachments.length > 0 ? attachments : undefined;
    setAttachments([]);
    void askEM(query, carried);
  };

  /* The active route: one vector, or a melted pair. */
  const activeVector = emVector
    ? emVectors.find((s) => s.id === emVector) ?? null
    : null;
  const fusionPair = emFusion
    .map((id) => emVectors.find((s) => s.id === id))
    .filter((s): s is (typeof emVectors)[number] => Boolean(s));
  const hasWindow = Boolean(activeVector) || fusionPair.length === 2;

  /* THE SCOPE LAW — the branches belong only to the vector window this
     thread stands in: the active vector (and its fusion) ride along. */
  const scopeHint =
    [activeVector?.name, ...fusionPair.map((s) => s.name)]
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
        {emMessages.length === 0 && emStatus === "idle" && !emError ? (
          /* the room belongs to the tree — the canopy stands over it */
          embedded ? (
            <CrystalEmpty worldId="evolvemed" onAsk={(q) => void askEM(q)} extra={<EmWindowPills centered />} />
          ) : (
            <div className="h-full" aria-hidden="true" />
          )
        ) : (
          <>
            {emMessages.map((m, i) => (
              <div
                key={m.id}
                ref={
                  i === emMessages.length - 1
                    ? (node) => {
                        latestRef.current = node;
                      }
                    : undefined
                }
              >
                {m.notesVector ? (
                  <EmNotesBlock vectorId={m.notesVector} />
                ) : (
                  <EmExchange
                    role={m.role}
                    text={m.text}
                    formulas={m.formulas}
                    sections={m.sections}
                    seal={m.seal}
                    animate={i === emMessages.length - 1 && emStatus !== "loading"}
                    index={i}
                    hasVisual={Boolean(m.artifact || m.visual)}
                    messageId={m.id}
                    visualRequest={m.visualRequest}
                    failed={m.failed}
                    retryDisabled={emStatus === "loading"}
                  />
                )}
                {/* the branches of this exchange — connected with the
                    Evolve Med branch of the living tree */}
                {m.role === "em" &&
                  m.text.trim() &&
                  !m.notesVector &&
                  !m.artifact &&
                  !m.visual && (
                    <div className="mt-1 pl-11">
                      <ReplyBranches
                        message={m}
                        kind="em"
                        active={
                          i === emMessages.length - 1 && emStatus !== "loading"
                        }
                        disabled={emStatus === "loading"}
                        onPick={() => {}}
                        contextQuery={emVisitorBefore(emMessages, i)}
                        scopeHint={scopeHint}
                        askFn={(q) => {
                          if (emStatus !== "loading") void askEM(q);
                        }}
                      />
                    </div>
                  )}
              </div>
            ))}
            {emStatus === "loading" && (
              <div
                ref={(node) => {
                  loadingRef.current = node;
                }}
                className="pl-11"
              >
                <EmThinking />
              </div>
            )}
            {emStatus === "error" && emError && (
              <div className="ml-11 rounded-xl border border-[var(--destructive)]/25 bg-[color-mix(in_srgb,var(--destructive)_6%,transparent)] px-4 py-3">
                <p className="text-[15.5px] leading-relaxed text-foreground/85">
                  {t("Evolve Med could not finish the revealing.")}
                </p>
                <p className="mt-1 text-[15px] italic text-muted-foreground">
                  {emError}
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
        category="evolvemed"
        scopeHint={scopeHint}
        open={
          embedded
            ? summoned
            : emMessages.length === 0 && emStatus === "idle" && !emError
              ? true
              : summoned || emStatus === "loading"
        }
        onPick={(q) => {
          /* the tree stays open — the new branches grow from the pressed
             whisper; the answer's own reveal folds the tree in time */
          if (emStatus !== "loading") void askEM(q);
        }}
        onClose={() => setSummoned(false)}
        disabled={emStatus === "loading"}
        testIdPrefix="em-canopy"
        introSub={
          emMessages.length === 0 && emStatus === "idle" && !emError
            ? t(
                "Bring a directive — an intention, a therapeutic goal, an archive to keep — and Evolve Med compiles it into a living blueprint, routed across the four vector windows, in prose and in the mechanisms that run the living machine."
              )
            : null
        }
        introExtra={
          emMessages.length === 0 && emStatus === "idle" && !emError ? (
            <EmWindowPills centered />
          ) : null
        }
        contextText={emMessages
          .slice(-6)
          .map((m) => m.text)
          .join("\n")}
        channeling={
          [...emMessages]
            .reverse()
            .find((m) => m.role === "em" && m.branches?.length)?.branches ??
          null
        }
        liveLoading={emStatus === "loading"}
        liveQuestion={lastEmVisitor?.text || null}
        liveAnswer={lastEmReply?.text || null}
        onLatch={onCanopyLatch}
      />
      )}

      {/* the active vector line — sits above the composer while talking */}
      {hasWindow && (
        <div className="shrink-0 px-3 pt-2 sm:px-5">
          <div className="mx-auto flex w-full max-w-[720px] flex-wrap items-center gap-1.5">
            {activeVector && (
              <span
                className="mono-label flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] uppercase tracking-[0.18em] text-foreground/80"
                style={{
                  borderColor:
                    "color-mix(in srgb, var(--scope-a) 40%, transparent)",
                }}
                data-testid="em-active-vector"
              >
                <Activity className="size-3 text-[var(--scope-a)]" aria-hidden="true" />
                {t(activeVector.name)}
                <button
                  type="button"
                  onClick={() => pinEmNotes(activeVector.id)}
                  aria-label={t("Show the window's notes")}
                  title={t("Show the window's notes")}
                  data-testid="em-experience-active"
                  className="focus-glow rounded-full text-muted-foreground transition-colors hover:text-foreground"
                >
                  <StickyNote className="size-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEmVector(null)}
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
                data-testid="em-active-fusion"
              >
                {t(fusionPair[0].name)} × {t(fusionPair[1].name)}
                <button
                  type="button"
                  onClick={() => setEmFusion([])}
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

      {/* the quiet re-invitation — the conversation alive, no vector
          open: the drop-down waits right above the composer */}
      {!hasWindow && emMessages.length > 0 && (
        <div className="shrink-0 px-3 pt-1.5 sm:px-5">
          <EmWindowPills />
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
          embedded || emMessages.length === 0 && emStatus === "idle" && !emError
            ? true
            : summoned || emStatus === "loading" || canopyLatch
        }
        onSummon={() => setSummoned(true)}
        disabled={emStatus === "loading"}
        testIdPrefix="em-composer"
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
              disabled={emStatus === "loading"}
              testIdPrefix="em-composer"
            />
            )}
            <label htmlFor="em-query" className="sr-only">
              {t("Ask Evolve Med")}
            </label>
            <textarea
              id="em-query"
              ref={textareaRef}
              rows={1}
              value={emDraft}
              onChange={(e) => setEmDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder={t("Ask Evolve Med…")}
              className="nice-scroll max-h-[120px] flex-1 resize-none bg-transparent py-2 text-[16px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
            />
            <ChatInputExtras
              scope="evolvemed"
              size="2xs"
              withCall={false}
              disabled={emStatus === "loading"}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
            />
            <button
              type="submit"
              disabled={!canSend}
              aria-label={t("Send to Evolve Med")}
              data-testid="em-send"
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

export function EvolveMed({
  compact = false,
  embedded = false,
  place: placeProp,
  onPlace,
}: {
  compact?: boolean;
  /** inside a crystal world: the jewels choose the chamber and Back is the world's; only history and new chat remain here */
  embedded?: boolean;
  place?: EmPlace;
  onPlace?: (p: EmPlace) => void;
}) {
  const exitEvolveMed = useMirror((s) => s.exitEvolveMed);
  /* worn through the mosaic, the piece's own frame already holds the way back (one Back, not two stacked on each other); the room then stands below the frame's own hands (Back left, Controls right) so nothing of it is covered */
  const wornByPiece = useFragments((s) => s.active !== null);
  const setEmVector = useMirror((s) => s.setEmVector);
  const pinEmNotes = useMirror((s) => s.pinEmNotes);
  const [innerPlace, setInnerPlace] = useState<EmPlace>("chat");
  const place = placeProp ?? innerPlace;
  const setPlace = onPlace ?? setInnerPlace;
  const [historyOpen, setHistoryOpen] = useState(false);
  const t = useT();

  const worldRootRef = useRef<HTMLDivElement | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);

  return (
    <div
      ref={worldRootRef}
      className={cn("scope-evolvemed relative flex h-full flex-col", !embedded && wornByPiece && "pt-14")}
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
            onClick={exitEvolveMed}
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
              items={EM_TOOL_ITEMS}
              activeId={place}
              placeholder="Tools"
              onSelect={(id) => setPlace(id as EmPlace)}
              testIdPrefix="em-tools"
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
            <WorldNewChat world="evolvemed" />
          </div>
        </div>
      </div>

      {/* ---------- the nexus — reaching the very top of the world ---------- */}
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
              <EvolveMedChat embedded={embedded} />
            ) : (
              <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
                <motion.div
                  key={place}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45 }}
                  className="pb-8"
                >
                  {/* return to the nexus */}
                  <div className="cc-return mb-4 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setPlace("chat")}
                      className="focus-glow group flex h-8 items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--scope-a)_30%,transparent)] bg-[color-mix(in_srgb,var(--scope-a)_7%,transparent)] px-3.5 text-[14.5px] font-medium text-foreground/85 transition-all duration-300 hover:border-[color-mix(in_srgb,var(--scope-a)_50%,transparent)]"
                    >
                      <Activity className="size-3.5 text-[var(--scope-a)]" aria-hidden="true" />
                      {t("Back to the Nexus")}
                    </button>
                  </div>

                  {place === "vectors" && (
                    <EmVectorsTab
                      onOpenInNexus={(vectorId) => {
                        if (vectorId) {
                          setEmVector(vectorId);
                          pinEmNotes(vectorId);
                        }
                        setPlace("chat");
                      }}
                    />
                  )}
                  {place === "instruments" && <EmInstrumentsTab />}
                  {place === "codex" && <EmCodexTab compact={compact} />}
                </motion.div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* the conversation shelf — every past chat, kept on this device */}
      <ChatHistoryPanel
        surface="em"
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
      />
    </div>
  );
}
