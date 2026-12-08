"use client";

import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { isPageHidden } from "@/lib/page-lifecycle";
import {
  Check,
  CircleAlert,
  Copy,
  FileText,
  Leaf,
  RotateCcw,
  Send,
} from "lucide-react";
import PublishToGathering from "@/components/gathering/PublishToGathering";
import { useMirror, type ChatMessage } from "@/lib/mirror-store";
import { cleanCopyText } from "@/lib/copy-clean";
import { SCOPE_META, sectionImage } from "@/lib/entity-theme";
import { auraFor, INK_AURA, type Aura } from "@/lib/aura";
import { useTheme } from "next-themes";
import { useT } from "@/lib/i18n";
import type { Mode, Scope } from "@/lib/mirror-types";
import { cn } from "@/lib/utils";
import { findTerms } from "@/lib/data/lexicon";
import { ListenButton } from "./ListenButton";
import { ShareButton } from "./ShareButton";
import { voiceProfile } from "@/lib/voice-profiles";
import {
  AkashicLoading,
  ForgeLoading,
  HelixLoading,
  LeafLoading,
  ManifestLoading,
  MirrorSphereLoading,
  PlanetLoading,
  QuantumLoading,
} from "./ThemedLoadings";
import { IntelligenceOrb } from "@/components/ui/intelligence-orb";
import { StreamReveal } from "./StreamReveal";
import type { ChannelingVariant } from "./MirrorChanneling";
import { TermPopover } from "./TermPopover";
import { SideArtifact } from "./SideArtifactLazy";
import { ReplyBranches } from "./ReplyBranches";
import {
  PreparedPromptFallback,
  VisualizationCard,
  VisualizationPending,
} from "./VisualizationCard";

/* ---------- parsing the transmission into rich blocks ---------- */

type Block =
  | { kind: "para"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "signature"; text: string };

function parseBlocks(text: string): Block[] {
  const raw = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const blocks: Block[] = [];

  raw.forEach((p, i) => {
    const isLast = i === raw.length - 1;
    if (isLast && (p.startsWith("—") || p.startsWith("—"))) {
      blocks.push({ kind: "signature", text: p });
      return;
    }
    const lines = p.split("\n").map((l) => l.trim());
    const isList =
      lines.length > 0 &&
      lines.every((l) => l.startsWith("- ") || l.startsWith("• "));
    if (isList) {
      blocks.push({
        kind: "list",
        items: lines.map((l) => l.replace(/^[-•]\s*/, "")),
      });
      return;
    }
    /* ONE single format: the opening line is prose like every other
       line — no second style, no parted voice — the whole reply reads
       as one continuous, classic, hand-held page. */
    blocks.push({ kind: "para", text: p });
  });

  return blocks;
}

/* ---------- one reading voice — prose with the glowing terms -------- */

/**
 * Render one block of prose in the Mirror's single hand. The most
 * important terms carry a soft glow — double-click (or double-tap)
 * one and its meaning opens; at most two glow per block so the page
 * stays a pleasure, never a test.
 */
function TermProse({ text }: { text: string }) {
  const hits = useMemo(() => findTerms(text, 2), [text]);
  if (hits.length === 0) return <>{text}</>;

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  hits.forEach((hit, i) => {
    if (hit.start > cursor) parts.push(text.slice(cursor, hit.start));
    parts.push(
      <span
        key={`${hit.entry.term}-${i}`}
        data-term={hit.entry.term}
        className="term-glow cursor-help"
      >
        {text.slice(hit.start, hit.end)}
      </span>
    );
    cursor = hit.end;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));
  return <>{parts}</>;
}

/* ---------- small themed pieces ---------- */

/* The mirror's own waiting voice — honest, unhurried, in the house's
   own tongue. No visitors from orbit, no saucers: the mirror speaks
   of its own work only. */
const WAITING_PHRASES = [
  "The mirror listens — your answer is taking shape…",
  "Gathering the threads of your question…",
  "Coherence is forming — the pieces are finding their place…",
  "The words are being woven…",
  "Reflecting on what you carry…",
  "A long breath, a careful answer…",
];

/* Each transmission draws its own light — in the dark. On the classic
   white page every card wears the same clean neutral ink. */
function useAura(seed: string): Aura {
  const { resolvedTheme } = useTheme();
  return resolvedTheme === "dark" ? auraFor(seed) : INK_AURA;
}

/* THE CHANNEL'S OWN FORMING TELL — every category breathes its own
   waiting shape: the healing leaf, the small world, the quantum's
   orbits, the forge's ember, the record's tome. No ship, no machine —
   each room's own quiet living thing (the owner's law). */
function ScopeFormingTell({ scope }: { scope?: Scope }) {
  switch (scope) {
    case "healing":
      return <LeafLoading />;
    case "interplanetary":
      return <PlanetLoading />;
    case "quantum":
      return <QuantumLoading />;
    case "manifesting":
      return <ManifestLoading />;
    case "akashic":
      return <AkashicLoading />;
    case "forge":
      return <ForgeLoading />;
    case "evolvemed":
      return <HelixLoading />;
    default:
      return <MirrorSphereLoading />;
  }
}

/* ---------- loading ---------- */

/**
 * The forming view — the visitor's question, the little visitor and
 * one cryptic phrase. Purely presentational: the phrase index is
 * owned by the channel, so the moment of reveal can freeze exactly
 * what was on stage and dissolve it without a single changed pixel.
 */
export function LoadingTransmission({
  query,
  phase,
  scope,
  longWait = false,
}: {
  query: string;
  phase: number;
  /** the channel's own identity — its forming tell and its words */
  scope?: Scope;
  /** true once the wait has run long — the reassurance line rises */
  longWait?: boolean;
}) {
  const t = useT();
  /* The forming card already glows with the light it will carry. */
  const aura = useAura(`forming-${query}-${phase}`);

  return (
    <div
      className="mt-8"
      aria-live="polite"
      aria-busy="true"
      style={{ "--scope-a": aura.a, "--scope-b": aura.b } as CSSProperties}
    >
      {query && (
        <div className="relative mx-auto mb-6 max-w-[620px]">
          <span
            className="pointer-events-none absolute -left-1 -top-5 select-none font-serif text-[45px] leading-none opacity-40"
            style={{ color: "var(--scope-a)" }}
            aria-hidden="true"
          >
            “
          </span>
          {/* THE ALWAYS-IN-VIEW LAW — a long question clamps to a soft
              horizon so the little visitor and the phrase below stand
              in the frame at once; the page never reads as blank while
              the mirror listens. The full words stay in the DOM for
              every screen reader. */}
          <div className="relative max-h-[136px] overflow-hidden [m[mask-image:linear-gradient(180deg,black_62%,transparent_100%)]">
            <p className="ink-hand ink-soft line-clamp-5 px-6 text-[16.5px] italic leading-[1.85]">
              {query}
            </p>
          </div>
        </div>
      )}
      {/* no circle, no spinner, no skeleton — the little visitor and
          the cryptic phrases keep the seeker company, and beside the
          phrase the house's intelligence orb (directive §7) wears the
          manifest's opalescent light, mapped to the one real event:
          the request is live and the mirror is weaving */}
      {/* the channel's own living tell — the healing leaf, the small
          world, the sphere; never a machine, never a ship */}
      <ScopeFormingTell scope={scope} />
      <div
        className="mt-4 flex h-6 items-center justify-center gap-2.5 px-4 text-center"
        aria-hidden="true"
      >
        <IntelligenceOrb state="working" flavor="manifest" size={26} />
        {/* initial={false} — the first phrase is on stage at once, so
            the reveal's dissolving echo is pixel-identical from its
            very first frame */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={phase}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="text-[15.5px] italic leading-relaxed text-muted-foreground"
          >
            {t(WAITING_PHRASES[phase] ?? WAITING_PHRASES[0])}
          </motion.p>
        </AnimatePresence>
      </div>
      {/* the long breath — when the wait runs long, the mirror says so
          instead of going quiet */}
      <AnimatePresence>
        {longWait && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="mx-auto mt-1.5 max-w-[440px] px-4 text-center text-[13.5px] italic leading-relaxed text-muted-foreground/70"
          >
            {t(
              "A long question takes a long breath — the mirror is still weaving."
            )}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- rich body ---------- */

const staggerItem = {
  hidden: { opacity: 0, y: 14 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.12 + i * 0.14, duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

const stillItem = {
  hidden: { opacity: 1 },
  show: () => ({ opacity: 1 }),
};

function TransmissionBody({ text }: { text: string }) {
  const blocks = useMemo(() => parseBlocks(text), [text]);
  /* the akashic hand — the first paragraph opens with a drop cap,
     exactly as the records of the Library are written */
  const firstParaIndex = blocks.findIndex((b) => b.kind === "para");

  return (
    <div>
      {blocks.map((b, i) => {
        if (b.kind === "signature") {
          return (
            <motion.div
              key={i}
              custom={i}
              variants={staggerItem}
              initial="hidden"
              animate="show"
              className="pt-4"
            >
              <div
                className="mb-3 h-px w-full"
                style={{
                  background:
                    "linear-gradient(90deg, color-mix(in srgb, var(--scope-a) 32%, transparent), transparent)",
                }}
              />
              <p className="ink-hand ink-soft text-center text-[15.5px] italic leading-relaxed">
                {b.text}
              </p>
            </motion.div>
          );
        }
        if (b.kind === "list") {
          return (
            <motion.ul
              key={i}
              custom={i}
              variants={staggerItem}
              initial="hidden"
              animate="show"
              className="space-y-2.5"
            >
              {b.items.map((item, j) => (
                <li key={j} className="flex items-start gap-3">
                  <span
                    className="mt-[10px] inline-block size-1.5 shrink-0 rotate-45"
                    style={{ background: "var(--scope-a)" }}
                    aria-hidden="true"
                  />
                  <span className="ink-hand text-[16.5px] leading-[1.9] text-foreground/88 sm:text-[17px]">
                    {item}
                  </span>
                </li>
              ))}
            </motion.ul>
          );
        }
        return (
          <motion.p
            key={i}
            custom={i}
            variants={staggerItem}
            initial="hidden"
            animate="show"
            className={cn(
              "ink-hand whitespace-pre-wrap text-[17.5px] leading-[1.95] text-foreground/92",
              i === firstParaIndex &&
                "first-letter:float-left first-letter:mr-3 first-letter:mt-[7px] first-letter:text-[51px] first-letter:font-semibold first-letter:leading-[0.8]"
            )}
          >
            <TermProse text={b.text} />
          </motion.p>
        );
      })}
    </div>
  );
}

/* ---------- the vision itself — one exchange may carry an image -------
   Exported: the realm's own rooms render the vision inline now — the
   making never leaves the conversation (the working room is gone). */
export function ExchangeVisual({ message }: { message: ChatMessage }) {
  const t = useT();
  const askScopeVisual = useMirror((s) => s.askScopeVisual);
  const activeMode = useMirror((s) => s.activeMode);

  if (message.visual === "pending") {
    return (
      <VisualizationPending
        accent="var(--scope-a)"
        testIdPrefix="scope-visual"
        repaint
      />
    );
  }
  if (message.visual === "error") {
    return (
      <div
        className="glass rounded-2xl border border-[color-mix(in_srgb,var(--hairline)_65%,transparent)] px-4 py-3.5"
        data-testid="scope-visual-error"
      >
        <p className="text-[15px] italic leading-relaxed text-foreground/80">
          {t(
            "The painter has left the atelier — image creation is disabled in ReflectMe. The Mirror keeps speaking in words."
          )}
        </p>
      </div>
    );
  }
  if (!message.artifact) return null;
  const artifact = message.artifact;
  if (!artifact.imageUrl && artifact.slides.length === 0) {
    return (
      <PreparedPromptFallback
        artifact={artifact}
        accent="var(--scope-a)"
        testIdPrefix="scope-visual"
        onPaint={() =>
          void askScopeVisual(
            activeMode,
            message.visualRequest ?? artifact.subject,
            {
              id: message.id,
              request: message.visualRequest ?? artifact.subject,
              prompt: artifact.prompt,
              subject: artifact.subject,
              mode: artifact.mode,
            }
          )
        }
      />
    );
  }
  return (
    <VisualizationCard
      artifact={artifact}
      accent="var(--scope-a)"
      testIdPrefix="scope-visual"
      onRegenerate={() =>
        void askScopeVisual(activeMode, message.visualRequest ?? artifact.subject, {
          id: message.id,
          request: message.visualRequest ?? artifact.subject,
          prompt: artifact.prompt,
          subject: artifact.subject,
          mode: artifact.mode,
        })
      }
    />
  );
}

/* ---------- one completed exchange ---------- */

/* MEMOIZED — the forming view's unhurried clocks tick inside the parent
   (once a second at most); the memo keeps those breaths from reaching
   into every settled exchange of the thread. Only a change of message,
   position or channel state redraws a card. */
export const Exchange = memo(function Exchange({
  message,
  index,
  animate,
  scope,
  retryDisabled,
}: {
  message: ChatMessage;
  index: number;
  animate: boolean;
  scope: Scope;
  retryDisabled?: boolean;
}) {
  const scopeMeta = SCOPE_META[scope];
  const [copied, setCopied] = useState(false);
  /* THE PUBLICATION HAND — this very transmission carried to the hall */
  const [publishOpen, setPublishOpen] = useState(false);
  const t = useT();
  /* Each card draws its own light — quietly, never spoken of. */
  const aura = useAura(message.id);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cleanCopyText(message.text));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      /* clipboard unavailable — quiet fail */
    }
  };

  const item = animate ? staggerItem : stillItem;
  const hasVisual = Boolean(message.artifact || message.visual);

  /* THE QUESTION THAT NEVER LANDED — the transmission failed, so only
     the visitor's half of the exchange is drawn: the query, dimmed and
     marked, one touch from being sent again. No frame, no body, no
     branches — nothing came back to render. */
  if (message.failed) {
    return (
      <motion.article
        initial={{ opacity: animate ? 0 : 1, y: animate ? 12 : 0 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: animate ? 0.55 : 0, ease: [0.22, 1, 0.36, 1] as const }}
        aria-label={t("Transmission {n}", { n: index + 1 })}
        style={{ "--scope-a": aura.a, "--scope-b": aura.b } as CSSProperties}
        className="pt-7 first:pt-0"
      >
        <div className="mb-4 flex items-center gap-3">
          <span
            className="mono-label rounded-full border px-2 py-0.5 text-[12px]"
            style={{
              borderColor: "color-mix(in srgb, var(--scope-a) 30%, transparent)",
              color: "color-mix(in srgb, var(--scope-a) 85%, white)",
            }}
          >
            {t("{scope} · exchange {n}", {
              scope: t(scopeMeta.label),
              n: String(index + 1).padStart(2, "0"),
            })}
          </span>
          <span
            className="h-px flex-1"
            style={{
              background:
                "linear-gradient(90deg, color-mix(in srgb, var(--scope-a) 24%, transparent), transparent)",
            }}
            aria-hidden="true"
          />
        </div>

        <div className="relative mx-auto max-w-[620px]">
          <span
            className="pointer-events-none absolute -left-1 -top-5 select-none font-serif text-[45px] leading-none opacity-40"
            style={{ color: "var(--scope-a)" }}
            aria-hidden="true"
          >
            “
          </span>
          <p className="ink-hand ink-soft px-6 text-[16.5px] italic leading-[1.85] opacity-70">
            {message.query}
          </p>
          <div
            data-testid="failed-msg"
            className="mt-3 flex flex-wrap items-center justify-center gap-1.5 px-6"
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
              onClick={() =>
                useMirror.getState().retryFailed(scope as Mode, message.id)
              }
              className="focus-glow flex items-center gap-1 rounded-full border hairline px-2.5 py-1 text-[12px] text-foreground/85 transition-all duration-300 hover:border-[var(--hairline-hover)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              {t("Send again")}
            </button>
          </div>
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      initial={{ opacity: animate ? 0 : 1, y: animate ? 12 : 0 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: animate ? 0.55 : 0, ease: [0.22, 1, 0.36, 1] as const }}
      aria-label={t("Transmission {n}", { n: index + 1 })}
      style={{ "--scope-a": aura.a, "--scope-b": aura.b } as CSSProperties}
      className="pt-7 first:pt-0"
    >
      {/* index ribbon */}
      <div className="mb-4 flex items-center gap-3">
        <span
          className="mono-label rounded-full border px-2 py-0.5 text-[12px]"
          style={{
            borderColor: "color-mix(in srgb, var(--scope-a) 30%, transparent)",
            color: "color-mix(in srgb, var(--scope-a) 85%, white)",
          }}
        >
          {t("{scope} · exchange {n}", {
            scope: t(scopeMeta.label),
            n: String(index + 1).padStart(2, "0"),
          })}
        </span>
        <span
          className="h-px flex-1"
          style={{
            background:
              "linear-gradient(90deg, color-mix(in srgb, var(--scope-a) 24%, transparent), transparent)",
          }}
          aria-hidden="true"
        />
      </div>

      {/* query echo */}
      <div className="relative mx-auto max-w-[620px]">
        <span
          className="pointer-events-none absolute -left-1 -top-5 select-none font-serif text-[45px] leading-none opacity-40"
          style={{ color: "var(--scope-a)" }}
          aria-hidden="true"
        >
          “
        </span>
        <p className="ink-hand ink-soft px-6 text-[16.5px] italic leading-[1.85]">
          {message.query}
        </p>
        {message.attachments &&
          (message.attachments.images > 0 ||
            message.attachments.docNames.length > 0) && (
            <div
              className="mt-2 flex flex-wrap justify-end gap-1 px-6"
              data-testid="exchange-attachments"
            >
              {message.attachments.images > 0 && (
                <span className="mono-label flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] text-muted-foreground">
                  <FileText className="size-2.5" aria-hidden="true" />
                  {t("an image")}
                </span>
              )}
              {message.attachments.docNames.map((name) => (
                <span
                  key={name}
                  className="mono-label flex max-w-[200px] items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] text-muted-foreground"
                >
                  <FileText className="size-2.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{name}</span>
                </span>
              ))}
            </div>
          )}
      </div>

      {/* themed frame */}
      <div className="scope-frame-card relative mt-6 overflow-hidden rounded-2xl">
        {/* the scope's own image behind the words — kept for deep space
            only; the light theme reads on clean daylight, as asked */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.13] hidden dark:block"
          aria-hidden="true"
          style={{
            backgroundImage: `url(${sectionImage(scopeMeta.imageKey)})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            maskImage:
              "radial-gradient(ellipse 90% 80% at 50% 0%, black 30%, transparent 78%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 90% 80% at 50% 0%, black 30%, transparent 78%)",
            mixBlendMode: "screen",
          }}
        />
        <span className="scope-corner scope-corner-tl" aria-hidden="true" />
        <span className="scope-corner scope-corner-tr" aria-hidden="true" />
        <span className="scope-corner scope-corner-bl" aria-hidden="true" />
        <span className="scope-corner scope-corner-br" aria-hidden="true" />
        <div
          className="animate-line-breathe h-px w-full"
          style={{
            background:
              "linear-gradient(90deg, transparent, var(--scope-a) 30%, var(--scope-b) 70%, transparent)",
          }}
          aria-hidden="true"
        />

        <div className="relative px-6 py-6 sm:px-10 sm:py-8">
          {/* listen + copy + publish — the only actions, one quiet row (words only;
              a direct-generation artifact carries no words of its own) */}
          {!hasVisual && message.text.trim() && (
            <div className="mb-4 flex items-center justify-end gap-2">
              <ListenButton text={message.text} cacheKey={message.id} profile={voiceProfile("transmission")} />
              <button
                type="button"
                onClick={handleCopy}
                aria-label={copied ? t("copied") : t("copy")}
                title={copied ? t("copied") : t("copy")}
                className="focus-glow flex size-8 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground"
              >
                {copied ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
              </button>
              <ShareButton
                text={message.text}
                title={t("A transmission of the mirror")}
                cacheKey={message.id}
                variant="bare"
                className="focus-glow flex size-8 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:border-[var(--hairline-hover)] hover:text-foreground"
              />
              {/* THE PUBLICATION HAND — the transmission carried to the
                  hall as a reflection, its birthplace remembered */}
              <button
                type="button"
                onClick={() => setPublishOpen(true)}
                aria-label={t("Publish to the hall")}
                title={t("Publish to the hall")}
                data-testid="transmission-publish"
                className="focus-glow flex size-8 items-center justify-center rounded-full border hairline text-[#a1844a] transition-all duration-300 hover:border-[color-mix(in_srgb,#c9a75c_45%,transparent)]"
              >
                <Send className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
          {hasVisual ? (
            <ExchangeVisual message={message} />
          ) : (
            <>
              <TransmissionBody text={message.text} />
              {/* THE TELLING RESTS — a reply the visitor stopped by hand
                  stands honestly marked: the words above are everything
                  the mirror spoke before the stop. */}
              {message.stopped && (
                <p className="mono-label mt-4 text-[9.5px] uppercase tracking-[0.24em] text-muted-foreground/60">
                  {t("The telling rests where you stopped it")}
                </p>
              )}
              {/* the branches where the signature used to live — grown
                  from this very exchange, linked with the tree's hub */}
              <ReplyBranches
                message={message}
                kind={scope as Mode}
                active={animate}
                disabled={!animate}
                onPick={() => {}}
              />
            </>
          )}
          {/* the side activities — a whole world brought into the channel,
              living quietly beneath the mirror's words */}
          {message.sideArtifact && !hasVisual && (
            <SideArtifact
              kind={message.sideArtifact.kind}
              resonance={message.sideArtifact.resonance}
              resume={message.sideArtifact.resume}
              tool={message.sideArtifact.tool}
            />
          )}
        </div>
      </div>

      {/* THE PUBLICATION HAND — this transmission carried to the hall:
          its own words, the channel remembered as its birthplace, the
          private record on the shelf never exposed by the offering */}
      <PublishToGathering
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        payload={{
          sourcePortal: "channeling",
          recentSector: "observatory",
          titleHint: (message.query ?? "").slice(0, 120) || undefined,
          suggestedTitle:
            (message.query ?? "").slice(0, 140) || "A transmission of the mirror",
          preview: message.text.slice(0, 4000),
          generic: true,
          contentTypeLabel: "Reflection / Transmission",
        }}
      />
    </motion.article>
  );
});

/* ---------- the healing apothecary — one quiet stand at the thread's
   end, offered only in the Healing channel once a transmission has
   been revealed ---------- */

function ApothecaryStand({ concern }: { concern: string }) {
  const askRemedy = useMirror((s) => s.askRemedy);
  const t = useT();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.35, ease: [0.22, 1, 0.36, 1] as const }}
      className="mt-9 flex flex-col items-center pb-1 text-center"
      data-testid="apothecary-stand"
    >
      <p className="mono-label text-[11px] uppercase tracking-[0.22em] text-muted-foreground/60">
        {t("The healing apothecary")}
      </p>
      <button
        type="button"
        onClick={() => void askRemedy(concern)}
        aria-label={t("Prepare a remedy")}
        data-testid="prepare-remedy"
        className="focus-glow mt-3 flex h-10 items-center gap-2.5 rounded-full border px-5 text-[14.5px] font-medium text-foreground/90 transition-all duration-300 hover:-translate-y-px hover:glow-sm"
        style={{
          borderColor: "color-mix(in srgb, #52525b 42%, transparent)",
          background:
            "linear-gradient(120deg, color-mix(in srgb, #52525b 15%, transparent), color-mix(in srgb, #71717a 13%, transparent))",
        }}
      >
        <Leaf
          className="size-4"
          style={{ color: "color-mix(in srgb, #52525b 55%, white)" }}
          aria-hidden="true"
        />
        {t("Prepare a remedy")}
      </button>
      <p className="mt-2.5 max-w-[320px] text-[13.5px] italic leading-relaxed text-muted-foreground/70">
        {t("Prepared from what has been spoken here")}
      </p>
    </motion.div>
  );
}

/* ---------- main view: one independent channel per scope ---------- */

/* THE INK'S OWN FOLLOW — the room's thread keeps the leading edge in
   view while the words stream; the visitor's own upward climb releases
   the follow (their climb is their own), and touching bottom again
   takes the hand back. No nested scroll pane, no mid-line clipping:
   the thread itself carries the growing reply. */
function findScrollAncestor(node: HTMLElement | null): HTMLElement | null {
  let el = node?.parentElement ?? null;
  while (el) {
    const style = window.getComputedStyle(el);
    const oy = style.overflowY;
    if (
      (oy === "auto" || oy === "scroll" || oy === "overlay") &&
      el.scrollHeight > el.clientHeight + 4
    ) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}

export function TransmissionView() {
  const activeMode = useMirror((s) => s.activeMode);
  const session = useMirror((s) => s.sessions[s.activeMode]);
  const remedyStatus = useMirror((s) => s.remedyStatus);
  const t = useT();

  const scope: Scope = activeMode;
  const meta = SCOPE_META[scope];

  /* each channel's revealing glass wears its own authentic light —
     the same one its forming view breathes (the stars' floor, the
     healing tide, the manifest's opening iris) */
  const revealLight: ChannelingVariant =
    scope === "healing"
      ? "tide"
      : (scope as string) === "manifesting"
        ? "aperture"
        : "starfall";

  /* the streaming word is each channel's own — the healing room
     listens, the sky's room reads the signal, the rest speak plain */
  const streamingLabel =
    scope === "healing"
      ? t("The mirror listens with you")
      : scope === "interplanetary"
        ? t("The mirror reads the signal")
        : t("The mirror is speaking");

  /* The apothecary serves the concern most recently spoken — the last
     exchange's question, held quietly until the thread rests. */
  const lastSpoken = useMemo(
    () =>
      scope === "healing"
        ? (session.messages.at(-1)?.query ?? null)
        : null,
    [scope, session.messages]
  );

  /* The unhurried forming phrases — their rhythm is owned here so the
     reveal can freeze the exact phrase that was on stage. */
  const messagesLength = session.messages.length;
  const status = session.status;
  const [formingPhase, setFormingPhase] = useState(0);
  const [formingAge, setFormingAge] = useState(0);

  /* the long-breath clock — one second at a time while the mirror
     listens; reset with the phase at every fresh forming */
  useEffect(() => {
    if (status !== "loading") return;
    const id = window.setInterval(
      () => {
        /* the hidden clock does not age the forming — it resumes on return */
        if (isPageHidden()) return;
        setFormingAge((a) => a + 1);
      },
      1000
    );
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    if (status !== "loading") return;
    const id = window.setInterval(
      () => {
        /* the hidden room cycles no phrases — the beat waits for eyes */
        if (isPageHidden()) return;
        setFormingPhase((p) => (p + 1) % WAITING_PHRASES.length);
      },
      2400
    );
    return () => window.clearInterval(id);
  }, [status]);

  /* THE SMOOTH REVEAL — when the reply lands, the forming view must
     not vanish in a hard cut (that one-frame blank is the flicker the
     visitor sees before the transmission card layers in). Instead the
     forming view remains on stage for one breath as a weightless echo,
     pinned exactly where it stood, dissolving while the card rises
     beneath it. The echo's question and phrase are frozen from the
     loading moment, and the echo is derived during render (React's
     sanctioned state-adjustment pattern) — so it joins the very same
     committed render as the landed reply, before the browser paints:
     the first frame of the reveal is pixel-identical to the last frame
     of the wait. Not one blank frame, not one jump. */
  const [revealing, setRevealing] = useState<{
    mode: Mode;
    query: string;
  } | null>(null);
  const [watched, setWatched] = useState({ status, mode: activeMode });
  /* Seeded from the live session: a channel that mounts MID-RECEPTION
     (a suggestion was struck from the observatory) must already carry
     the forming record, or its reveal would lose the echo. */
  const [forming, setForming] = useState(() => ({
    query: session.activeQuery,
    visible: session.messages.at(-1)?.visual !== "pending",
  }));

  if (watched.status !== status || watched.mode !== activeMode) {
    const prev = watched;
    setWatched({ status, mode: activeMode });
    if (status === "loading") {
      /* The forming view is on stage only while the newest message is
         not itself a pending visualization — that card conducts its
         own reception inside the frame. */
      setForming({
        query: session.activeQuery || forming.query,
        visible: session.messages.at(-1)?.visual !== "pending",
      });
      if (prev.status !== "loading") {
        setFormingPhase(0);
        setFormingAge(0);
      }
    } else if (prev.status === "loading" && forming.visible) {
      setRevealing({ mode: activeMode, query: forming.query });
    }
  }

  /* The thread begins where it begins: opening, reloading or switching
     into a channel keeps the thread at its BEGINNING. New generations
     load from the TOP — the newest exchange settles its first line at
     the top of the view and the visitor reads downward from there.
     One law above all: the moment a suggestion is struck — even after
     the thread already carries conversations — the frame must meet
     THAT exchange, while it forms and again when it lands. */
  const topRef = useRef<HTMLDivElement | null>(null);
  const latestRef = useRef<HTMLDivElement | null>(null);
  const loadingRef = useRef<HTMLDivElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const baseline = useRef({
    mode: activeMode,
    len: messagesLength,
    status,
    fresh: true,
  });

  useEffect(() => {
    const b = baseline.current;
    const sameMode = b.mode === activeMode;
    const grew = sameMode && messagesLength !== b.len;
    const startedLoading =
      sameMode && !grew && status === "loading" && b.status !== "loading";
    const becameError =
      sameMode &&
      !grew &&
      !startedLoading &&
      status === "error" &&
      b.status !== "error";

    baseline.current = {
      mode: activeMode,
      len: messagesLength,
      status,
      fresh: false,
    };

    if (b.fresh || !sameMode) {
      /* First sight of the channel — arriving from the observatory the
         transmission may ALREADY be forming (a suggestion was struck
         and the channel mounted mid-reception): meet it where it
         forms, never wait above the older thread. A channel entering
         with a failed transmission meets the error; otherwise it
         rests at its beginning. */
      if (status === "loading") {
        /* centered — the little visitor and the phrase stand mid-frame,
           never below the fold of their own long question */
        loadingRef.current?.scrollIntoView({ block: "center" });
      } else if (status === "error") {
        errorRef.current?.scrollIntoView({ block: "start" });
      } else if (!sameMode) {
        topRef.current?.scrollIntoView({ block: "start" });
      }
      return;
    }
    if (grew) {
      latestRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      /* the answer must own the frame — re-affirm once the entrance
         has settled, in case the first glide was preempted */
      const id = window.setTimeout(() => {
        latestRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 450);
      return () => window.clearTimeout(id);
    }
    if (startedLoading) {
      loadingRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }
    if (becameError) {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeMode, messagesLength, status]);

  /* THE READER'S OWN HAND — while the reply streams, the thread follows
     the ink unless the reader climbs; touching bottom re-takes the hand. */
  const streamRef = useRef<HTMLDivElement | null>(null);
  const followRef = useRef(true);
  const autoScrollAt = useRef(0);
  const streaming = status === "loading" && Boolean(session.streamText);

  /* the hand's own ear — an upward scroll that the follow did not write
     releases it; near the bottom it takes the hand back */
  useEffect(() => {
    if (!streaming) {
      followRef.current = true;
      return;
    }
    const node = streamRef.current;
    if (!node) return;
    const scroller = findScrollAncestor(node);
    if (!scroller) return;
    let lastTop = scroller.scrollTop;
    const onScroll = () => {
      const top = scroller.scrollTop;
      const own = Date.now() - autoScrollAt.current < 160;
      if (!own && top < lastTop - 2) followRef.current = false;
      const nearBottom =
        scroller.scrollHeight - top - scroller.clientHeight < 72;
      if (nearBottom) followRef.current = true;
      lastTop = top;
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [streaming, activeMode]);

  /* THE FOLLOW — every painted breath keeps the leading edge in view
     (when the reader has not climbed): one instant step, never a race */
  useEffect(() => {
    if (!streaming || !followRef.current) return;
    const node = streamRef.current;
    if (!node) return;
    const scroller = findScrollAncestor(node);
    if (!scroller) return;
    const delta =
      node.getBoundingClientRect().bottom -
      scroller.getBoundingClientRect().bottom +
      16;
    if (delta > 0) {
      autoScrollAt.current = Date.now();
      scroller.scrollTop += delta;
    }
  }, [streaming, session.streamText]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] as const }}
      aria-label={`${meta.label} channel — mirror transmissions`}
      className={cn(
        "scope-" + scope,
        "mx-auto w-full max-w-[760px] px-1 pb-6 pt-6 sm:pt-8"
      )}
    >
      {/* the meaning-carrier — one quiet portal for every glowing term */}
      <TermPopover />

      {/* beginning anchor — opening a channel keeps the thread here */}
      <div ref={topRef} aria-hidden="true" className="h-px" />

      {/* ---------- thread ---------- */}
      {session.messages.length === 0 &&
        session.status === "idle" &&
        !session.error && (
          <div className="scope-frame-card relative mt-2 overflow-hidden rounded-2xl glass px-6 py-9 text-center">
            <span className="scope-corner scope-corner-tl" aria-hidden="true" />
            <span className="scope-corner scope-corner-tr" aria-hidden="true" />
            <span className="scope-corner scope-corner-bl" aria-hidden="true" />
            <span className="scope-corner scope-corner-br" aria-hidden="true" />
            <p className="text-[17.5px] font-medium text-foreground/85">
              {t("This channel is quiet.")}
            </p>
            <p className="mx-auto mt-2 max-w-[380px] text-[15.5px] leading-relaxed text-muted-foreground">
              {t(
                "Every scope keeps its own private channel — ask from the composer below to open the first transmission."
              )}
            </p>
          </div>
        )}

      {session.messages.map((m, i) => (
        <div
          key={m.id}
          ref={
            i === session.messages.length - 1
              ? (node) => {
                  latestRef.current = node;
                }
              : undefined
          }
          className={
            i === session.messages.length - 1 ? "relative" : undefined
          }
        >
          <Exchange
            message={m}
            index={i}
            scope={scope}
            animate={i === session.messages.length - 1 && session.status !== "loading"}
            retryDisabled={session.status === "loading"}
          />
          {/* the dissolving echo — the forming view's final breath,
              overlaid on the rising transmission so the handoff reads
              as one continuous dissolve instead of a flicker */}
          {i === session.messages.length - 1 &&
            revealing &&
            revealing.mode === activeMode && (
              <motion.div
                data-reveal-echo=""
                initial={{ opacity: 1, y: 0 }}
                animate={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.46, ease: "easeOut" }}
                onAnimationComplete={() => setRevealing(null)}
                className="pointer-events-none absolute inset-x-0 top-0 z-10"
                aria-hidden="true"
              >
                <LoadingTransmission
                  query={revealing.query}
                  phase={formingPhase}
                  scope={scope}
                />
              </motion.div>
            )}
        </div>
      ))}

      {scope === "healing" &&
        session.status !== "loading" &&
        remedyStatus !== "crafting" &&
        lastSpoken && <ApothecaryStand concern={lastSpoken} />}

      {session.status === "loading" &&
        session.messages.at(-1)?.visual !== "pending" && (
        <div
          ref={(node) => {
            loadingRef.current = node;
            streamRef.current = node;
          }}
        >
          {/* THE REVEALING WORD — the answer arrives as it is written:
              while the lane streams, the words stand here in the room
              itself; the forming view below is only the quiet before
              the first breath, and the final card takes the words home
              (a soft fade covers the handoff) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          >
            {session.streamText ? (
              <StreamReveal
                text={session.streamText}
                variant={revealLight}
                query={session.activeQuery}
                label={t(streamingLabel)}
                stripCx
              />
            ) : (
              <LoadingTransmission
                query={session.activeQuery}
                phase={formingPhase}
                scope={scope}
                longWait={formingAge >= 12}
              />
            )}
          </motion.div>
        </div>
      )}

      {session.status === "error" && (
        <motion.div
          ref={errorRef}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] as const }}
          className="scope-frame-card mt-8 rounded-2xl glass p-6 text-center"
        >
          <p className="text-[17px] leading-relaxed text-foreground/85">
            {t(
              "The field received your question but could not complete the transmission."
            )}
          </p>
          <p className="mt-2 text-[15.5px] italic text-muted-foreground">
            {session.error ? t(session.error) : ""}
          </p>
        </motion.div>
      )}

      {/* new generations settle at the TOP of this anchor — the reader
          begins at their first line and scrolls down for the rest */}
      <div aria-hidden="true" className="h-px" />
    </motion.section>
  );
}
