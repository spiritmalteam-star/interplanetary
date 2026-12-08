"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Heart,
  Link2,
  LoaderCircle,
  MessageCircle,
  Upload,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import {
  gatherJson,
  KIND_META,
  Sigil,
  timeAgo,
  type EchoData,
  type GatheringIdentity,
  type GatheringPostData,
  type PostKind,
  type RegionInfo,
} from "./shared";

/* ------------------------------------------------------------------ */
/*  THE STREAM — the gathering's own scroll. The field (the compose),  */
/*  the makings (real visitor publications only — nothing enters the   */
/*  stream that a gatherer did not offer themselves), the touches and  */
/*  the echoes. The scroll's order is the algorithm of resonance:      */
/*  the server ranks, the client simply walks and asks for more.       */
/* ------------------------------------------------------------------ */

const COMPOSE_KINDS: PostKind[] = ["intention", "image", "video", "creation"];

/* --------------------------- THE FIELD ------------------------------ */

export function ComposeField({
  identity,
  regions,
  onPublished,
}: {
  identity: GatheringIdentity;
  regions: RegionInfo[];
  onPublished: (post: GatheringPostData) => void;
}) {
  const t = useT();
  const [kind, setKind] = useState<PostKind>("intention");
  const [body, setBody] = useState("");
  const [region, setRegion] = useState<string>(identity.region ?? "");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const mediaKind = kind === "image" || kind === "video";

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pickFile = () => fileInput.current?.click();

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    if (!f) return;
    const limit = kind === "video" ? 30 * 1024 * 1024 : 8 * 1024 * 1024;
    if (f.size > limit) {
      toast.error(
        t(
          kind === "video"
            ? "Moving images rest under 30 MB."
            : "Paintings rest under 8 MB."
        )
      );
      return;
    }
    setFile(f);
  };

  const publish = useCallback(async () => {
    if (busy) return;
    if (!body.trim() && !file) {
      toast.error(t("A making carries words, an image, or a video."));
      return;
    }
    setBusy(true);
    try {
      let mediaUrl: string | null = null;
      let mediaType: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/gathering/upload", { method: "POST", body: fd });
        const data = (await res.json().catch(() => null)) as {
          url?: string;
          mediaType?: string;
          error?: string;
        } | null;
        if (!res.ok || !data?.url) {
          toast.error(t(data?.error ?? "The keeping stumbled. Rest, then offer it again."));
          setBusy(false);
          return;
        }
        mediaUrl = data.url;
        mediaType = data.mediaType ?? kind;
      }
      const out = await gatherJson<{ post: GatheringPostData }>("/api/gathering/post", {
        method: "POST",
        body: JSON.stringify({
          kind,
          body: body.trim(),
          mediaUrl,
          mediaType,
          region: region || null,
        }),
      });
      if (!out.ok) {
        toast.error(t(out.error));
        setBusy(false);
        return;
      }
      onPublished(out.data.post);
      setBody("");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      toast.success(t("The making entered the field."));
    } finally {
      setBusy(false);
    }
  }, [busy, body, file, kind, region, onPublished, t]);

  return (
    <section
      data-testid="gathering-field"
      className="rounded-2xl border hairline bg-card p-4 shadow-sm sm:p-5"
    >
      <p className="mono-label text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
        {t("The field")}
      </p>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={
          kind === "intention"
            ? t("What are you gathering? Breathe an intention into the field…")
            : t("Carry a few words with what you offer…")
        }
        rows={2}
        maxLength={2000}
        data-testid="gathering-compose-input"
        className="nice-scroll mt-2 w-full resize-none rounded-xl border hairline bg-background px-3 py-2.5 text-sm leading-relaxed text-foreground outline-none transition-colors duration-300 placeholder:text-muted-foreground/60 focus:border-[var(--hairline-hover)]"
      />

      {previewUrl && (
        <div className="mt-2 overflow-hidden rounded-xl border hairline bg-background">
          {kind === "video" ? (
            <video src={previewUrl} className="max-h-56 w-full object-contain" controls muted />
          ) : (
             
            <img src={previewUrl} alt={t("The making you are about to offer")} className="max-h-56 w-full object-contain" />
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {COMPOSE_KINDS.map((k) => {
          const meta = KIND_META[k];
          const Icon = meta.icon;
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKind(k);
                setFile(null);
              }}
              data-testid={`gathering-kind-${k}`}
              className={cn(
                "focus-glow flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all duration-300",
                kind === k
                  ? "border-[var(--gd)] bg-[color-mix(in_srgb,var(--gd)_14%,var(--background))] text-foreground"
                  : "hairline text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-3" aria-hidden="true" />
              {t(meta.label)}
            </button>
          );
        })}

        {mediaKind && (
          <button
            type="button"
            onClick={pickFile}
            data-testid={`gathering-attach-${kind}`}
            className="focus-glow flex items-center gap-1.5 rounded-full border hairline px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-all duration-300 hover:text-foreground"
          >
            <Upload className="size-3" aria-hidden="true" />
            {file ? t("Choose again") : t("Choose a file")}
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          hidden
          accept={mediaKind === true && kind === "video" ? "video/mp4,video/webm,video/quicktime" : "image/png,image/jpeg,image/webp,image/gif"}
          onChange={onFile}
        />

        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          aria-label={t("The region this making is localized in")}
          className="focus-glow ml-auto max-w-[190px] truncate rounded-full border hairline bg-background px-2.5 py-1 text-[11px] text-muted-foreground outline-none transition-colors duration-300 hover:text-foreground"
        >
          <option value="">{t("No region")}</option>
          {regions.map((r) => (
            <option key={r.id} value={r.id}>
              {r.glyph} {r.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={publish}
          disabled={busy}
          data-testid="gathering-publish"
          className="focus-glow flex items-center gap-1.5 rounded-full bg-[var(--gd)] px-3 py-1.5 text-[11px] font-semibold text-[color-mix(in_srgb,var(--gd)_92%,black)] transition-all duration-300 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? (
            <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowRight className="size-3" aria-hidden="true" />
          )}
          {t("Enter the field")}
        </button>
      </div>
    </section>
  );
}

/* --------------------------- THE ECHOES ----------------------------- */

function EchoThread({ postId, onAdded }: { postId: string; onAdded: () => void }) {
  const t = useT();
  const [echoes, setEchoes] = useState<EchoData[] | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void gatherJson<{ echoes: EchoData[] }>(
      `/api/gathering/comment?postId=${encodeURIComponent(postId)}`
    ).then((out) => {
      if (live && out.ok) setEchoes(out.data.echoes);
    });
    return () => {
      live = false;
    };
  }, [postId]);

  const speak = async () => {
    if (busy || !draft.trim()) return;
    setBusy(true);
    const out = await gatherJson<{ echo: EchoData }>("/api/gathering/comment", {
      method: "POST",
      body: JSON.stringify({ postId, body: draft.trim() }),
    });
    if (out.ok) {
      setEchoes((prev) => [...(prev ?? []), out.data.echo]);
      setDraft("");
      onAdded();
    } else {
      toast.error(t(out.error));
    }
    setBusy(false);
  };

  return (
    <div className="mt-2 rounded-xl border hairline bg-background p-2.5">
      {echoes === null ? (
        <p className="py-1 text-[11px] text-muted-foreground">{t("Listening for the echoes…")}</p>
      ) : echoes.length === 0 ? (
        <p className="py-1 text-[11px] text-muted-foreground">{t("No echoes yet — the first word is yours.")}</p>
      ) : (
        <ul className="nice-scroll max-h-44 space-y-2 overflow-y-auto pr-1">
          {echoes.map((e) => (
            <li key={e.id} className="text-[12px] leading-relaxed">
              <span className="font-semibold text-foreground">{e.authorName}</span>{" "}
              <span className="text-muted-foreground/70">· {timeAgo(e.createdAt)}</span>
              <p className="text-foreground/85">{e.body}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex items-center gap-1.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void speak();
            }
          }}
          placeholder={t("Add an echo…")}
          maxLength={500}
          className="min-w-0 flex-1 rounded-full border hairline bg-card px-3 py-1.5 text-[12px] outline-none transition-colors duration-300 placeholder:text-muted-foreground/60 focus:border-[var(--hairline-hover)]"
        />
        <button
          type="button"
          onClick={speak}
          disabled={busy || !draft.trim()}
          className="focus-glow flex size-7 shrink-0 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:text-foreground disabled:opacity-40"
          aria-label={t("Speak the echo")}
        >
          {busy ? (
            <LoaderCircle className="size-3 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowRight className="size-3" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}

/* -------------------------- THE MAKING ------------------------------ */

function PostCard({
  post,
  onResonated,
}: {
  post: GatheringPostData;
  onResonated: (id: string, voted: boolean, resonance: number) => void;
}) {
  const t = useT();
  const [openEchoes, setOpenEchoes] = useState(false);
  const [busy, setBusy] = useState(false);
  const meta = KIND_META[post.kind] ?? KIND_META.intention;
  const KindIcon = meta.icon as LucideIcon;

  const touch = async () => {
    if (busy) return;
    setBusy(true);
    const out = await gatherJson<{ voted: boolean; resonance: number }>(
      "/api/gathering/resonate",
      { method: "POST", body: JSON.stringify({ postId: post.id }) }
    );
    if (out.ok) {
      onResonated(post.id, out.data.voted, out.data.resonance);
    } else {
      toast.error(t(out.error));
    }
    setBusy(false);
  };

  const share = async () => {
    const line = `${post.authorName} — The Gathering`;
    try {
      const url = `${window.location.origin}/#gathering:${post.id}`;
      if (navigator.share) {
        await navigator.share({ title: line, text: post.body.slice(0, 120), url });
        return;
      }
      await navigator.clipboard.writeText(`${line}\n${post.body.slice(0, 120)}\n${url}`);
      toast.success(t("The making's trail is copied — carry it anywhere."));
    } catch {
      /* the visitor declined or the clipboard is quiet — silent */
    }
  };

  return (
    <article
      data-testid="gathering-post"
      className="rounded-2xl border hairline bg-card p-4 shadow-sm"
    >
      <header className="flex items-center gap-2.5">
        <Sigil name={post.authorName} seed={post.id.length * 7919} className="size-9" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-[13px] font-semibold text-foreground">
              {post.authorName}
            </p>
            {post.mine && (
              <span className="rounded-full border hairline px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted-foreground">
                {t("yours")}
              </span>
            )}
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <KindIcon className={cn("size-3", meta.tone)} aria-hidden="true" />
            {t(meta.label)}
            <span aria-hidden="true">·</span>
            {timeAgo(post.createdAt)}
            {post.region && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{t("in a field")} #{post.region.split("-")[0]}</span>
              </>
            )}
          </p>
        </div>
      </header>

      {post.body && (
        <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-foreground/90">
          {post.body}
        </p>
      )}

      {post.mediaUrl && post.mediaType === "image" && (
         
        <img
          src={post.mediaUrl}
          alt={post.body ? post.body.slice(0, 120) : t("A painting offered to the gathering")}
          loading="lazy"
          className="mt-3 max-h-[420px] w-full rounded-xl border hairline object-contain bg-background"
        />
      )}
      {post.mediaUrl && post.mediaType === "video" && (
        <video
          src={post.mediaUrl}
          controls
          preload="metadata"
          className="mt-3 max-h-[420px] w-full rounded-xl border hairline bg-background"
        />
      )}

      <footer className="mt-3 flex items-center gap-1">
        <button
          type="button"
          onClick={touch}
          disabled={busy}
          data-testid="gathering-resonate"
          aria-pressed={post.voted}
          className={cn(
            "focus-glow flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all duration-300 disabled:opacity-60",
            post.voted
              ? "border-[color-mix(in_srgb,var(--gd)_50%,transparent)] bg-[color-mix(in_srgb,var(--gd)_12%,var(--background))] text-foreground"
              : "hairline text-muted-foreground hover:text-foreground"
          )}
        >
          <Heart
            className={cn("size-3.5", post.voted && "fill-current")}
            aria-hidden="true"
          />
          {post.resonance}
        </button>
        <button
          type="button"
          onClick={() => setOpenEchoes((v) => !v)}
          data-testid="gathering-echoes"
          className="focus-glow flex items-center gap-1.5 rounded-full border hairline px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-all duration-300 hover:text-foreground"
        >
          <MessageCircle className="size-3.5" aria-hidden="true" />
          {post.echoes}
        </button>
        <button
          type="button"
          onClick={share}
          aria-label={t("Carry this making with you")}
          title={t("Carry this making with you")}
          className="focus-glow flex size-7 items-center justify-center rounded-full border hairline text-muted-foreground transition-all duration-300 hover:text-foreground"
        >
          <Link2 className="size-3.5" aria-hidden="true" />
        </button>
      </footer>

      {openEchoes && <EchoThread postId={post.id} onAdded={() => {}} />}
    </article>
  );
}

/* --------------------------- THE STREAM ----------------------------- */

export function GatheringStream({
  identity,
  regions,
  refreshedAt,
}: {
  identity: GatheringIdentity;
  regions: RegionInfo[];
  /** Bumped by the world when the identity changes — the stream re-sorts its own votes. */
  refreshedAt: number;
}) {
  const t = useT();
  const [posts, setPosts] = useState<GatheringPostData[]>([]);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const sentinel = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const load = useCallback(
    async (p: number, replace: boolean) => {
      setLoading(true);
      const out = await gatherJson<{
        posts: GatheringPostData[];
        pages: number;
      }>(`/api/gathering/feed?page=${p}`);
      if (out.ok) {
        setPosts((prev) => (replace ? out.data.posts : [...prev, ...out.data.posts]));
        setPages(out.data.pages);
        setPage(p);
      }
      setLoading(false);
    },
    []
  );

  useEffect(() => {
    /* the first breath is scheduled a beat later — the effect body
       itself never sets state, it only winds the clock */
    const id = window.setTimeout(() => void load(0, true), 0);
    return () => window.clearTimeout(id);
    // the stream breathes with the world's own refresh
  }, [load, refreshedAt]);

  /* THE QUIET REACHER — one more page when the walk nears the end */
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loading && page + 1 < pages) {
          void load(page + 1, false);
        }
      },
      { rootMargin: "400px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [load, loading, page, pages]);

  const onPublished = (post: GatheringPostData) => {
    setPosts((prev) => [post, ...prev]);
    requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const onResonated = (id: string, voted: boolean, resonance: number) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, voted, resonance } : p))
    );
  };

  return (
    <div className="space-y-3">
      <div ref={topRef} />
      <ComposeField identity={identity} regions={regions} onPublished={onPublished} />
      {posts.map((p) => (
        <PostCard key={p.id} post={p} onResonated={onResonated} />
      ))}
      <div ref={sentinel} className="h-4" />
      {loading && (
        <div className="flex items-center justify-center gap-2 py-6 text-[12px] text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          {t("The field is being read…")}
        </div>
      )}
      {!loading && posts.length === 0 && (
        <div className="rounded-2xl border hairline bg-card p-6 text-center">
          <p className="text-[13px] font-medium text-foreground">
            {t("The field stands open.")}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
            {t(
              "Nothing has been offered yet — the first intention, the first painting, the first echo: all of them are waiting for a gatherer's hand."
            )}
          </p>
        </div>
      )}
      {!loading && posts.length > 0 && page + 1 >= pages && (
        <p className="py-4 text-center text-[11px] text-muted-foreground">
          {t("The whole field is held — older makings rest in the deep.")}
        </p>
      )}
    </div>
  );
}
