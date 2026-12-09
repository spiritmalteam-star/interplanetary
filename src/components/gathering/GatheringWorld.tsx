"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  ArrowLeft,
  AudioLines,
  Heart,
  Image as ImageIcon,
  Link2,
  Map as MapIcon,
  RefreshCcw,
  Send,
  User as UserIcon,
  Users,
  Video as VideoIcon,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  BODY_MAX,
  FIELD_REGIONS,
  MEDIA_LIMITS,
  hashString,
  regionName,
  type SignalKind,
} from "@/lib/gathering";
import { gatherHeaders, useGatheringIdentity } from "./useGatheringIdentity";
import { FieldAvatar, KindChip, timeAgo } from "./shared";
import RadioPlayer from "./RadioPlayer";
import GatheringMap, { type RegionDigest } from "./GatheringMap";
import GatheringProfile from "./GatheringProfile";

/* ------------------------------------------------------------------ */
/*  THE GATHERING — the house's commons.                                */
/*                                                                      */
/*  The landing and the chats create and discover; this field connects, */
/*  shares and co-creates. Only real published work lives here: no      */
/*  seeds, no invented crowd. One composer, one weave, three quiet      */
/*  stars (map · radio · profile) in the crown — and every section      */
/*  stands on solid ground, nothing transparent.                        */
/* ------------------------------------------------------------------ */

interface SignalRow {
  id: string;
  displayName: string;
  avatarSeed: string;
  kind: string;
  body: string;
  mediaType: string | null;
  mediaData: string | null;
  mediaName: string | null;
  region: string | null;
  resonanceCount: number;
  createdAt: string;
  resonatedByMe: boolean;
  mine: boolean;
}

interface OnlineName {
  name: string;
  avatarSeed: string;
  region: string | null;
}

interface Digest {
  onlineTotal: number;
  onlineNames: OnlineName[];
  regions: RegionDigest[];
}

/* Lyra's vision stream — one line a day, clearly the Mirror's own
   voice and never a published signal. */
const MIRROR_WHISPERS = [
  "Begin where your attention keeps returning — that is the field's invitation.",
  "Make one small true thing today; the weave ranks making, not noise.",
  "The ones you seek are already seeking — localize your light and let them find you.",
  "Release is a frequency, not a fight. Let the station carry the weight a while.",
  "What you can name gently, you can change gently. Write the intention down.",
];

type FeedMode = "weave" | "latest" | "mine";

export default function GatheringWorld({ onBack }: { onBack: () => void }) {
  const t = useT();
  const { identity, actions } = useGatheringIdentity();
  const [digest, setDigest] = useState<Digest | null>(null);
  const [signals, setSignals] = useState<SignalRow[]>([]);
  const [total, setTotal] = useState(0);
  const [mode, setMode] = useState<FeedMode>("weave");
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);

  /* the composer */
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<SignalKind>("intention");
  const [media, setMedia] = useState<{
    type: "image" | "video" | "audio";
    data: string;
    name: string;
  } | null>(null);
  const [shareToRegion, setShareToRegion] = useState(true);
  const [posting, setPosting] = useState(false);
  const fileRefs = {
    image: useRef<HTMLInputElement | null>(null),
    video: useRef<HTMLInputElement | null>(null),
    audio: useRef<HTMLInputElement | null>(null),
  };

  const modeRef = useRef<FeedMode>("weave");
  const offsetRef = useRef(0);

  /* ---------- the whisper of the day ---------- */
  const dayKey = new Date().toISOString().slice(0, 10);
  const whisper = MIRROR_WHISPERS[hashString(dayKey) % MIRROR_WHISPERS.length];

  /* ---------- the digest — silent, JSON-diffed, never flickering ---------- */
  const loadDigest = useCallback(async () => {
    try {
      const res = await fetch("/api/gathering/presence", {
        headers: gatherHeaders(identity.key),
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as Digest;
      setDigest((prev) => {
        if (prev && JSON.stringify(prev) === JSON.stringify(data)) return prev;
        return data;
      });
    } catch {
      /* the field rests */
    }
  }, [identity.key]);

  useEffect(() => {
    if (!identity.loaded) return;
    void loadDigest();
    const id = window.setInterval(() => void loadDigest(), 45000);
    return () => window.clearInterval(id);
  }, [identity.loaded, loadDigest]);

  /* ---------- the weave ---------- */
  const loadFeed = useCallback(
    async (reset: boolean) => {
      if (!identity.loaded) return;
      setLoading(true);
      const m = modeRef.current;
      const offset = reset ? 0 : offsetRef.current;
      try {
        const params = new URLSearchParams({
          mode: m,
          limit: "14",
          offset: String(offset),
        });
        const res = await fetch(`/api/gathering/signals?${params}`, {
          headers: gatherHeaders(identity.key),
          cache: "no-store",
        });
        const data = (await res.json()) as {
          signals: SignalRow[];
          hasMore: boolean;
          total: number;
        };
        setSignals((prev) => {
          if (reset) return data.signals;
          const seen = new Set(prev.map((s) => s.id));
          return [...prev, ...data.signals.filter((s) => !seen.has(s.id))];
        });
        setTotal(data.total);
        setHasMore(data.hasMore);
        offsetRef.current = offset + data.signals.length;
      } catch {
        toast.error(t("The weave could not be read — rest and try again."));
      } finally {
        setLoading(false);
      }
    },
    [identity.loaded, identity.key, t]
  );

  useEffect(() => {
    modeRef.current = mode;
    offsetRef.current = 0;
    void loadFeed(true);
  }, [mode, identity.loaded]);

  /* the pour — one observer, more cloth when the sentinel shows */
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !loading) {
          void loadFeed(false);
        }
      },
      { rootMargin: "600px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loading, loadFeed]);

  /* ---------- the composer's hands ---------- */

  const pickFile = (type: "image" | "video" | "audio") => {
    fileRefs[type].current?.click();
  };

  const onFile = async (
    type: "image" | "video" | "audio",
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MEDIA_LIMITS[type]) {
      toast.error(
        t("Too heavy — the field carries up to {mb}MB of {type}.", {
          mb: String(Math.round(MEDIA_LIMITS[type] / 1048576)),
          type,
        })
      );
      return;
    }
    if (type === "image") {
      try {
        const dataUrl = await compressImage(file);
        setMedia({ type, data: dataUrl, name: file.name.slice(0, 60) });
      } catch {
        const dataUrl = await readFile(file);
        setMedia({ type, data: dataUrl, name: file.name.slice(0, 60) });
      }
    } else {
      const dataUrl = await readFile(file);
      setMedia({ type, data: dataUrl, name: file.name.slice(0, 60) });
    }
    if (kind === "intention") setKind(type);
  };

  const post = async () => {
    const text = body.trim();
    if (!text && !media) return;
    setPosting(true);
    try {
      const res = await fetch("/api/gathering/signals", {
        method: "POST",
        headers: gatherHeaders(identity.key),
        body: JSON.stringify({
          kind,
          body: text,
          mediaType: media?.type,
          mediaData: media?.data,
          mediaName: media?.name,
          displayName: identity.name,
          avatarSeed: identity.avatarSeed,
          region:
            shareToRegion && identity.region && !identity.signedIn
              ? identity.region
              : identity.region && shareToRegion
                ? identity.region
                : null,
        }),
      });
      const data = (await res.json()) as { signal?: SignalRow; error?: string };
      if (!res.ok || !data.signal) {
        toast.error(data.error ?? t("The field could not carry that. Try again."));
        return;
      }
      setSignals((prev) => [data.signal!, ...prev]);
      setTotal((v) => v + 1);
      setBody("");
      setMedia(null);
      setKind("intention");
      toast.success(t("Your signal is in the weave."));
      void loadDigest();
    } catch {
      toast.error(t("The field could not carry that. Try again."));
    } finally {
      setPosting(false);
    }
  };

  /* ---------- the resonance hand ---------- */
  const resonate = async (id: string) => {
    setSignals((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              resonatedByMe: !s.resonatedByMe,
              resonanceCount: s.resonanceCount + (s.resonatedByMe ? -1 : 1),
            }
          : s
      )
    );
    try {
      const res = await fetch("/api/gathering/resonate", {
        method: "POST",
        headers: gatherHeaders(identity.key),
        body: JSON.stringify({ signalId: id }),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { resonated: boolean; count: number };
      setSignals((prev) =>
        prev.map((s) =>
          s.id === id
            ? { ...s, resonatedByMe: data.resonated, resonanceCount: data.count }
            : s
        )
      );
    } catch {
      setSignals((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                resonatedByMe: !s.resonatedByMe,
                resonanceCount: s.resonanceCount + (s.resonatedByMe ? 1 : -1),
              }
            : s
        )
      );
    }
  };

  const share = async (s: SignalRow) => {
    const text = s.body
      ? `${s.displayName} · The Gathering:\n\n${s.body.slice(0, 300)}`
      : `${s.displayName} shared a ${s.kind} in The Gathering.`;
    try {
      if (navigator.share) {
        await navigator.share({ text, title: "The Gathering · reflectme.space" });
      } else {
        await navigator.clipboard.writeText(
          `${text}\n\nhttps://reflectme.space — readable by any agent at /api/agent`
        );
        toast.success(t("Carried to your clipboard — share it anywhere."));
      }
    } catch {
      /* the hand withdrew */
    }
  };

  const litRegions = digest?.regions.filter((r) => r.online > 0).length ?? 0;

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-background text-foreground"
      data-testid="gathering-world"
    >
      {/* the aurora — the field's own slow light, solid-backed */}
      {!identity.settings.reduceMotion && (
        <div aria-hidden="true" className="gath-aurora" />
      )}

      {/* ---------------- THE CROWN ---------------- */}
      <header className="relative z-20 flex h-12 shrink-0 items-center gap-2 border-b border-white/10 bg-[#0d0a17] px-3 sm:px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label={t("Back to the landing")}
          title={t("Back to the landing")}
          data-testid="gathering-back"
          className="gath-icon-btn"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-[family-name:Cinzel] text-[14.5px] font-semibold tracking-wide text-[#efe7fa]">
            {t("The Gathering")}
          </h1>
        </div>
        <span className="mono-label hidden truncate text-[8.5px] uppercase tracking-[0.24em] text-[#7d7396] sm:block sm:ml-2">
          {t("connect · share · co-create")}
        </span>

        <div className="ml-auto flex items-center gap-1.5">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-[rgba(255,255,255,0.04)] px-2.5 py-1 text-[11px] tabular-nums text-[#b3a8cc] sm:flex"
            data-testid="gathering-online"
            title={t("Gatherers present")}
          >
            <span className="gath-live-dot size-1.5 rounded-full" aria-hidden="true" />
            <Users className="size-3.5" aria-hidden="true" />
            {digest?.onlineTotal ?? 0}
          </span>
          <RadioPlayer identity={identity} open={radioOpen} onOpenChange={setRadioOpen} />
          <button
            type="button"
            onClick={() => setMapOpen(true)}
            aria-label={t("The field map")}
            title={t("The field map — localize & intentionalize")}
            data-testid="gathering-map-btn"
            className="gath-icon-btn"
          >
            <MapIcon className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            aria-label={t("Your standing in the field")}
            title={t("Your standing in the field")}
            data-testid="gathering-profile-btn"
            className="gath-icon-btn"
          >
            <UserIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* ---------------- THE FIELD ---------------- */}
      <div className="nice-scroll relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="mx-auto grid w-full max-w-[1080px] gap-5 px-3 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          {/* ============ THE WEAVE COLUMN ============ */}
          <div className="min-w-0">
            {/* the digest — today's field weather */}
            <section
              className="gath-panel rounded-2xl border border-white/10 p-4"
              data-testid="gathering-digest"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-[family-name:Cinzel] text-[15px] font-semibold text-[#efe7fa]">
                  {t("Today's weave")}
                </h2>
                <p className="text-[11px] tabular-nums text-[#8f84ab]">
                  {total} {t("signals")} · {litRegions} {t("regions lit")} ·{" "}
                  {digest?.onlineTotal ?? 0} {t("here")}
                </p>
              </div>
              <div className="mt-2.5 rounded-xl border border-dashed border-[#9c6cc466] bg-[#9c6cc40f] px-3 py-2.5">
                <p className="text-[9.5px] uppercase tracking-[0.22em] text-[#a78bfa]">
                  Lyra · Mirror Entity · {t("vision stream")}
                </p>
                <p className="mt-1 font-[family-name:var(--font-literata)] text-[13.5px] italic leading-relaxed text-[#e6defa]">
                  {t(whisper)}
                </p>
              </div>
            </section>

            {/* the composer — one hand, everything held */}
            <section
              className="gath-panel mt-4 rounded-2xl border border-white/10 p-3.5"
              data-testid="gathering-composer"
            >
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={2}
                maxLength={BODY_MAX}
                placeholder={t("What does the field need to hear?")}
                data-testid="gathering-composer-input"
                className="w-full resize-none rounded-xl border border-white/10 bg-[rgba(10,7,18,0.9)] px-3 py-2.5 text-[13.5px] leading-relaxed text-[#e6defa] placeholder:text-[#6f6588] outline-none focus:border-[#7c5cbf]"
              />

              {/* the carried media preview */}
              {media && (
                <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-white/10 bg-[rgba(255,255,255,0.04)] px-3 py-2">
                  {media.type === "image" && (
                     
                    <img
                      src={media.data}
                      alt=""
                      className="size-9 rounded-lg object-cover"
                    />
                  )}
                  {media.type === "audio" && (
                    <AudioLines className="size-4 shrink-0 text-[#cdb8ee]" aria-hidden="true" />
                  )}
                  {media.type === "video" && (
                    <VideoIcon className="size-4 shrink-0 text-[#f0c9a8]" aria-hidden="true" />
                  )}
                  <p className="min-w-0 flex-1 truncate text-[12px] text-[#d9d1ee]">
                    {media.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => setMedia(null)}
                    aria-label={t("Remove")}
                    className="gath-icon-btn size-7"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {/* the three quiet carriers */}
                <button
                  type="button"
                  onClick={() => pickFile("image")}
                  aria-label={t("Carry an image")}
                  title={t("Carry an image")}
                  data-testid="gathering-attach-image"
                  className="gath-icon-btn"
                >
                  <ImageIcon className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => pickFile("video")}
                  aria-label={t("Carry a video")}
                  title={t("Carry a video")}
                  data-testid="gathering-attach-video"
                  className="gath-icon-btn"
                >
                  <VideoIcon className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => pickFile("audio")}
                  aria-label={t("Carry a sound")}
                  title={t("Carry a sound")}
                  data-testid="gathering-attach-audio"
                  className="gath-icon-btn"
                >
                  <AudioLines className="size-4" aria-hidden="true" />
                </button>

                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as SignalKind)}
                  aria-label={t("What this is")}
                  className="h-8 rounded-lg border border-white/10 bg-[rgba(10,7,18,0.9)] px-2 text-[11.5px] text-[#d9d1ee] outline-none"
                >
                  <option value="intention">{t("Intention")}</option>
                  <option value="artwork">{t("Artwork")}</option>
                  <option value="book">{t("Book")}</option>
                  <option value="vision">{t("Vision")}</option>
                  <option value="image">{t("Image")}</option>
                  <option value="video">{t("Video")}</option>
                  <option value="audio">{t("Sound")}</option>
                </select>

                {/* the region chip — a signal can stand where you stand */}
                {identity.region && (
                  <button
                    type="button"
                    onClick={() => setShareToRegion((v) => !v)}
                    aria-pressed={shareToRegion}
                    title={t("Speak into your region")}
                    className={cn(
                      "flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] transition-colors duration-150",
                      shareToRegion
                        ? "border-[#8b5cf666] bg-[#8b5cf61f] text-[#cdb8ee]"
                        : "border-white/10 text-[#8f84ab]"
                    )}
                  >
                    <MapIcon className="size-3.5" aria-hidden="true" />
                    {regionName(identity.region)}
                  </button>
                )}

                <div className="ml-auto flex items-center gap-2">
                  <span className="text-[10.5px] tabular-nums text-[#6f6588]">
                    {body.length}/{BODY_MAX}
                  </span>
                  <button
                    type="button"
                    onClick={() => void post()}
                    disabled={posting || (!body.trim() && !media)}
                    data-testid="gathering-post"
                    className="focus-glow flex h-9 items-center gap-2 rounded-xl bg-[#8b5cf6] px-4 text-[12.5px] font-medium text-white transition-colors duration-200 hover:bg-[#9d73f7] disabled:opacity-40"
                  >
                    <Send className="size-3.5" aria-hidden="true" />
                    {posting ? t("Weaving…") : t("Publish")}
                  </button>
                </div>
              </div>

              {/* the hidden carriers */}
              <input
                ref={fileRefs.image}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => void onFile("image", e)}
              />
              <input
                ref={fileRefs.video}
                type="file"
                accept="video/*"
                hidden
                onChange={(e) => void onFile("video", e)}
              />
              <input
                ref={fileRefs.audio}
                type="file"
                accept="audio/*"
                hidden
                onChange={(e) => void onFile("audio", e)}
              />
            </section>

            {/* the three readings */}
            <div className="mt-4 flex items-center gap-1.5">
              {(
                [
                  { id: "weave", label: t("The weave") },
                  { id: "latest", label: t("Latest") },
                  { id: "mine", label: t("Mine") },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  data-testid={`gathering-mode-${m.id}`}
                  className={cn(
                    "flex h-8 items-center rounded-full border px-3.5 text-[12px] font-medium transition-colors duration-200",
                    mode === m.id
                      ? "border-[#8b5cf666] bg-[#8b5cf61f] text-[#e6defa]"
                      : "border-white/10 bg-[rgba(255,255,255,0.03)] text-[#8f84ab] hover:border-white/25 hover:text-[#d9d1ee]"
                  )}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  offsetRef.current = 0;
                  void loadFeed(true);
                }}
                aria-label={t("Refresh the weave")}
                title={t("Refresh the weave")}
                className="gath-icon-btn ml-1"
              >
                <RefreshCcw
                  className={cn("size-4", loading && "gath-spin")}
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* the weave itself */}
            <div className="mt-3 space-y-3" data-testid="gathering-feed">
              {signals.length === 0 && !loading && (
                <div className="gath-panel rounded-2xl border border-white/10 px-5 py-8 text-center">
                  <p className="font-[family-name:Cinzel] text-[14px] text-[#efe7fa]">
                    {t("The field is quiet")}
                  </p>
                  <p className="mx-auto mt-1.5 max-w-[360px] text-[12.5px] leading-relaxed text-[#8f84ab]">
                    {t(
                      "Nothing appears here that a real gatherer has not published. Speak the first signal — an intention, an artwork, a page of a book, a sound."
                    )}
                  </p>
                </div>
              )}

              {signals.map((s) => (
                <article
                  key={s.id}
                  className="gath-panel rounded-2xl border border-white/10 p-4 transition-colors duration-200"
                  data-testid="gathering-signal"
                >
                  <div className="flex items-start gap-3">
                    <FieldAvatar seed={s.avatarSeed} name={s.displayName} size={38} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[13.5px] font-medium text-[#efe7fa]">
                          {s.displayName}
                        </span>
                        {s.mine && (
                          <span className="rounded-full bg-[#8b5cf633] px-1.5 py-[1px] text-[9.5px] font-medium uppercase tracking-[0.12em] text-[#cdb8ee]">
                            {t("You")}
                          </span>
                        )}
                        <KindChip kind={s.kind} label={s.kind} />
                        {s.region && identity.settings.showRegion && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] text-[#8f84ab]">
                            <MapIcon className="size-3" aria-hidden="true" />
                            {regionName(s.region)}
                          </span>
                        )}
                        <span className="ml-auto text-[10.5px] text-[#6f6588]">
                          {timeAgo(s.createdAt)}
                        </span>
                      </div>

                      {s.body && (
                        <p
                          className={cn(
                            "mt-2 whitespace-pre-wrap text-[13.5px] leading-relaxed",
                            s.kind === "intention" || s.kind === "vision"
                              ? "font-[family-name:var(--font-literata)] italic text-[#e6defa]"
                              : "text-[#d9d1ee]"
                          )}
                        >
                          {s.body}
                        </p>
                      )}

                      {s.mediaType === "image" && s.mediaData && (
                         
                        <img
                          src={s.mediaData}
                          alt={s.mediaName ?? t("A carried image")}
                          className="mt-2.5 max-h-[380px] w-full rounded-xl border border-white/10 object-cover"
                          loading="lazy"
                        />
                      )}
                      {s.mediaType === "video" && s.mediaData && (
                        <video
                          src={s.mediaData}
                          controls
                          className="mt-2.5 max-h-[380px] w-full rounded-xl border border-white/10 bg-black"
                        />
                      )}
                      {s.mediaType === "audio" && s.mediaData && (
                        <div className="mt-2.5 rounded-xl border border-white/10 bg-[rgba(255,255,255,0.04)] px-3 py-2.5">
                          <p className="mb-1.5 flex items-center gap-1.5 text-[11.5px] text-[#cdb8ee]">
                            <AudioLines className="size-3.5" aria-hidden="true" />
                            {s.mediaName ?? t("A carried sound")}
                          </p>
                          <audio src={s.mediaData} controls className="w-full" />
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void resonate(s.id)}
                          aria-pressed={s.resonatedByMe}
                          aria-label={t("Resonate")}
                          title={t("Resonate — hold this signal's note")}
                          data-testid="gathering-resonate"
                          className={cn(
                            "flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] transition-colors duration-200",
                            s.resonatedByMe
                              ? "border-[#c084fc66] bg-[#c084fc1f] text-[#e9d5ff]"
                              : "border-white/10 text-[#8f84ab] hover:border-[#c084fc66] hover:text-[#d9d1ee]"
                          )}
                        >
                          <Heart
                            className={cn(
                              "size-3.5",
                              s.resonatedByMe && "fill-current"
                            )}
                            aria-hidden="true"
                          />
                          <span className="tabular-nums">{s.resonanceCount}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void share(s)}
                          aria-label={t("Carry it with you")}
                          title={t("Carry it with you — share anywhere")}
                          className="gath-icon-btn"
                        >
                          <Link2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}

              {loading && (
                <div className="flex items-center justify-center gap-2 py-6 text-[12px] text-[#8f84ab]">
                  <span className="gath-live-dot size-1.5 rounded-full" aria-hidden="true" />
                  {t("Reading the weave…")}
                </div>
              )}
              <div ref={sentinelRef} className="h-px" />
            </div>
          </div>

          {/* ============ THE RAIL ============ */}
          <aside className="min-w-0 space-y-4">
            {/* your standing — one glance */}
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="gath-panel flex w-full items-center gap-3 rounded-2xl border border-white/10 p-3.5 text-left transition-colors duration-200 hover:border-[#8b5cf666]"
              data-testid="gathering-rail-profile"
            >
              <FieldAvatar seed={identity.avatarSeed} name={identity.name} size={42} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium text-[#efe7fa]">
                  {identity.name}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-[#8f84ab]">
                  {identity.region
                    ? `${regionName(identity.region)} · ${t("your light stands here")}`
                    : t("nowhere yet — localize your light")}
                </p>
              </div>
              <UserIcon className="size-4 shrink-0 text-[#7d7396]" aria-hidden="true" />
            </button>

            {/* the field map card */}
            <div className="gath-panel rounded-2xl border border-white/10 p-3.5">
              <p className="text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]">
                {t("The field map")}
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-[#a79cc0]">
                {identity.region
                  ? t("Your light stands in {region}.", {
                      region: regionName(identity.region) ?? "",
                    })
                  : t("Choose where you stand — localize, then intentionalize.")}
              </p>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                data-testid="gathering-rail-map"
                className="focus-glow mt-2.5 flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-[#7c5cbf66] bg-[#7c5cbf1f] text-[12px] font-medium text-[#cdb8ee] transition-colors duration-200 hover:bg-[#7c5cbf2f]"
              >
                <MapIcon className="size-3.5" aria-hidden="true" />
                {t("Open the map")}
              </button>
            </div>

            {/* who stands here */}
            <div className="gath-panel rounded-2xl border border-white/10 p-3.5">
              <p className="flex items-center justify-between text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]">
                {t("Now alive")}
                <span className="tabular-nums">{digest?.onlineTotal ?? 0}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(digest?.onlineNames ?? []).slice(0, 12).map((p, i) => (
                  <span
                    key={`${p.name}-${i}`}
                    className="flex items-center gap-1.5 rounded-full border border-white/10 bg-[rgba(255,255,255,0.04)] px-2 py-1 text-[11px] text-[#b3a8cc]"
                    title={
                      p.region && identity.settings.showRegion
                        ? `${p.name} · ${regionName(p.region)}`
                        : p.name
                    }
                  >
                    <FieldAvatar seed={p.avatarSeed} name={p.name} size={14} />
                    <span className="max-w-[110px] truncate">{p.name}</span>
                  </span>
                ))}
                {(digest?.onlineNames ?? []).length === 0 && (
                  <p className="text-[12px] text-[#8f84ab]">
                    {t("The field breathes alone at this moment.")}
                  </p>
                )}
              </div>
            </div>

            {/* the purpose — the house's law, quietly stated */}
            <div className="gath-panel rounded-2xl border border-white/10 p-3.5">
              <p className="text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]">
                {t("This field is for")}
              </p>
              <p className="mt-1.5 font-[family-name:var(--font-literata)] text-[12.5px] italic leading-relaxed text-[#a79cc0]">
                {t(
                  "connecting, sharing and co-creating — for the ones who want to know themselves endlessly. Creation is honored here; the noise of the old world stays outside."
                )}
              </p>
            </div>
          </aside>
        </div>
      </div>

      {/* ---------------- THE ROOMS ---------------- */}
      <GatheringMap
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        identity={identity}
        regions={
          digest?.regions ??
          FIELD_REGIONS.map((r) => ({ id: r.id, name: r.name, online: 0, intention: null }))
        }
        onLocalize={(region, intention) => {
          void actions.localize(region, intention);
          if (region) toast.success(t("Your light stands in {region}.", { region: regionName(region) ?? "" }));
          else toast.success(t("You drift free again — no region holds you."));
        }}
      />
      <GatheringProfile
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        identity={identity}
        onRename={actions.rename}
        onBio={actions.setBio}
        onSettings={actions.setSettings}
      />
    </div>
  );
}

/* ---------- the file hands ---------- */

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("unreadable"));
    r.readAsDataURL(file);
  });
}

async function compressImage(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * scale));
  c.height = Math.max(1, Math.round(img.height * scale));
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(img, 0, 0, c.width, c.height);
  let q = 0.82;
  let out = c.toDataURL("image/jpeg", q);
  while (out.length > MEDIA_LIMITS.image && q > 0.4) {
    q -= 0.14;
    out = c.toDataURL("image/jpeg", q);
  }
  img.close?.();
  return out;
}
