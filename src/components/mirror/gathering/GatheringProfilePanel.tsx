"use client";

import { useEffect, useState } from "react";
import {
  AtSign,
  BadgeCheck,
  BookOpen,
  Check,
  Dices,
  Fingerprint,
  Heart,
  LoaderCircle,
  MapPin,
  MessageCircle,
  PenLine,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useMirror } from "@/lib/mirror-store";
import { gatherJson, Sigil, type GatheringIdentity, type GatheringStats, type RegionInfo } from "./shared";
import { REGIONS } from "@/lib/gathering-regions";

/* ------------------------------------------------------------------ */
/*  THE GATHERER'S ROOM — the profile, in the manner of the high       */
/*  social houses: identity, the record of what their hands have       */
/*  gathered, and the quiet settings that tune their presence.         */
/*                                                                     */
/*  TWO STATES:                                                        */
/*   · A signed-in gatherer is their account's own self — the same     */
/*     passage the landing knows, one door away from the full room.    */
/*   · A guest carries an astral name the fountain gave them — stable, */
/*     theirs to keep, theirs to change.                               */
/* ------------------------------------------------------------------ */

function StatCell({
  icon: Icon,
  value,
  label,
}: {
  icon: typeof Heart;
  value: number;
  label: string;
}) {
  return (
    <div className="rounded-xl border hairline bg-background p-2.5 text-center">
      <Icon className="mx-auto size-3.5 text-[var(--gd)]" aria-hidden="true" />
      <p className="mt-1 text-[15px] font-semibold text-foreground" data-testid="gathering-stat-value">
        {value}
      </p>
      <p className="text-[9.5px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
  hint,
  testId,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      data-testid={testId}
      className="focus-glow flex w-full items-center gap-3 rounded-xl border hairline bg-background px-3 py-2.5 text-left transition-colors duration-300 hover:border-[var(--hairline-hover)]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[12.5px] font-medium text-foreground">{label}</span>
        {hint && <span className="mt-0.5 block text-[10.5px] leading-snug text-muted-foreground">{hint}</span>}
      </span>
      <span
        className={cn(
          "relative flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-300",
          checked ? "bg-[var(--gd)]" : "bg-muted"
        )}
      >
        <span
          className={cn(
            "absolute size-3.5 rounded-full bg-background transition-transform duration-300",
            checked ? "translate-x-[19px]" : "translate-x-[3px]"
          )}
        />
      </span>
    </button>
  );
}

export function GatheringProfilePanel({
  identity,
  regions,
  onClose,
  onIdentityChanged,
}: {
  identity: GatheringIdentity;
  regions: RegionInfo[];
  onClose: () => void;
  onIdentityChanged: (identity: GatheringIdentity, stats: GatheringStats) => void;
}) {
  const t = useT();
  const me = useMirror((s) => s.me);
  const openProfilePage = useMirror((s) => s.openProfilePage);
  const openAuth = useMirror((s) => s.openAuth);

  const [stats, setStats] = useState<GatheringStats | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(identity.name);
  const [bioDraft, setBioDraft] = useState(identity.bio);
  const [editingBio, setEditingBio] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setNameDraft(identity.name);
    setBioDraft(identity.bio);
  }, [identity.name, identity.bio]);

  useEffect(() => {
    let live = true;
    void gatherJson<{ stats: GatheringStats }>("/api/gathering/profile").then((out) => {
      if (live && out.ok) setStats(out.data.stats);
    });
    return () => {
      live = false;
    };
  }, [identity.key]);

  const save = async (patch: Record<string, unknown>) => {
    setBusy(true);
    const out = await gatherJson<{ identity: GatheringIdentity; stats: GatheringStats }>(
      "/api/gathering/profile",
      { method: "POST", body: JSON.stringify(patch) }
    );
    if (out.ok) {
      onIdentityChanged(out.data.identity, out.data.stats);
      setStats(out.data.stats);
    } else {
      toast.error(t(out.error));
    }
    setBusy(false);
  };

  const days = stats?.since
    ? Math.max(
        1,
        Math.floor((Date.now() - new Date(stats.since).getTime()) / 86_400_000)
      )
    : 1;

  return (
    <div
      data-testid="gathering-profile-panel"
      className="absolute inset-0 z-40 flex flex-col bg-background"
    >
      <div className="flex shrink-0 items-center gap-2 border-b hairline px-3 py-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("Back to the field")}
          title={t("Back to the field")}
          className="focus-glow flex size-8 items-center justify-center rounded-full border hairline text-muted-foreground transition-colors duration-300 hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
        <p className="mono-label text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
          {t("Your gathering room")}
        </p>
        <button
          type="button"
          onClick={() => save({ avatarSeed: Math.floor(Math.random() * 1_000_000) })}
          disabled={busy}
          aria-label={t("Weave a new sigil")}
          title={t("Weave a new sigil")}
          className="focus-glow ml-auto flex size-8 items-center justify-center rounded-full border hairline text-muted-foreground transition-colors duration-300 hover:text-foreground disabled:opacity-40"
        >
          {busy ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Dices className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="nice-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-md space-y-3 p-3">
          {/* THE IDENTITY */}
          <section className="rounded-2xl border hairline bg-card p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <Sigil name={identity.name} seed={identity.avatarSeed} className="size-14" />
              <div className="min-w-0 flex-1">
                {editingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      maxLength={40}
                      data-testid="gathering-name-input"
                      className="min-w-0 flex-1 rounded-lg border hairline bg-background px-2 py-1.5 text-[13px] outline-none focus:border-[var(--hairline-hover)]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        setEditingName(false);
                        if (nameDraft.trim() && nameDraft.trim() !== identity.name) {
                          await save({ name: nameDraft.trim() });
                        }
                      }}
                      aria-label={t("Keep the name")}
                      className="focus-glow flex size-7 items-center justify-center rounded-full bg-[var(--gd)] text-[color-mix(in_srgb,var(--gd)_92%,black)]"
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    data-testid="gathering-name-edit"
                    className="focus-glow group flex max-w-full items-center gap-1.5"
                  >
                    <p className="truncate text-[15px] font-semibold text-foreground">
                      {identity.name}
                    </p>
                    <PenLine
                      className="size-3 shrink-0 text-muted-foreground opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </button>
                )}
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                  {identity.signedIn ? (
                    <>
                      <BadgeCheck className="size-3 text-[var(--gd)]" aria-hidden="true" />
                      {t("Passage verified")}
                      {me?.email && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{me.email}</span>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                      <Fingerprint className="size-3" aria-hidden="true" />
                      {t("An astral name the fountain gave you — yours to keep or change")}
                    </>
                  )}
                </p>
                {identity.region && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                    <MapPin className="size-3" aria-hidden="true" />
                    {t(regions.find((r) => r.id === identity.region)?.name ?? identity.region)}
                  </p>
                )}
              </div>
            </div>

            {/* THE BIO */}
            {editingBio ? (
              <div className="mt-3">
                <textarea
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  rows={3}
                  maxLength={400}
                  placeholder={t("A few lines about the one behind the sigil…")}
                  className="nice-scroll w-full resize-none rounded-xl border hairline bg-background px-3 py-2 text-[12.5px] leading-relaxed outline-none focus:border-[var(--hairline-hover)]"
                />
                <div className="mt-2 flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBioDraft(identity.bio);
                      setEditingBio(false);
                    }}
                    className="focus-glow rounded-full border hairline px-3 py-1 text-[11px] text-muted-foreground transition-colors duration-300 hover:text-foreground"
                  >
                    {t("Rest")}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setEditingBio(false);
                      await save({ bio: bioDraft });
                    }}
                    className="focus-glow rounded-full bg-[var(--gd)] px-3 py-1 text-[11px] font-semibold text-[color-mix(in_srgb,var(--gd)_92%,black)] transition-all duration-300 hover:brightness-110"
                  >
                    {t("Keep it")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingBio(true)}
                className="focus-glow mt-3 block w-full rounded-xl border hairline bg-background p-2.5 text-left transition-colors duration-300 hover:border-[var(--hairline-hover)]"
              >
                <p className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
                  <AtSign className="size-3" aria-hidden="true" />
                  {t("About")}
                </p>
                <p
                  className={cn(
                    "mt-1 text-[12.5px] leading-relaxed",
                    identity.bio ? "text-foreground/85" : "text-muted-foreground/60"
                  )}
                >
                  {identity.bio || t("Write a few lines about the one behind the sigil…")}
                </p>
              </button>
            )}

            {/* THE TWO PASSAGE HANDS */}
            {identity.signedIn ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openProfilePage();
                }}
                data-testid="gathering-open-passage"
                className="focus-glow mt-3 flex w-full items-center justify-center gap-1.5 rounded-full border hairline px-3 py-2 text-[12px] font-medium text-foreground transition-colors duration-300 hover:border-[var(--hairline-hover)]"
              >
                <UserRound className="size-3.5" aria-hidden="true" />
                {t("Open the full passage room")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openAuth();
                }}
                data-testid="gathering-open-auth"
                className="focus-glow mt-3 flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--gd)] px-3 py-2 text-[12px] font-semibold text-[color-mix(in_srgb,var(--gd)_92%,black)] transition-all duration-300 hover:brightness-110"
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                {t("Pass the door — keep your makings forever")}
              </button>
            )}
          </section>

          {/* THE RECORD */}
          <section className="rounded-2xl border hairline bg-card p-4 shadow-sm">
            <p className="mono-label text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              {t("The record")}
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              <StatCell icon={BookOpen} value={stats?.posts ?? 0} label={t("makings")} />
              <StatCell icon={Heart} value={stats?.resonanceReceived ?? 0} label={t("received")} />
              <StatCell icon={Sparkles} value={stats?.resonanceGiven ?? 0} label={t("given")} />
              <StatCell icon={MessageCircle} value={stats?.echoes ?? 0} label={t("echoes")} />
            </div>
            <p className="mt-2 text-center text-[10.5px] text-muted-foreground">
              {t("{days} days in the field", { days })}
            </p>
          </section>

          {/* THE SETTINGS */}
          <section className="rounded-2xl border hairline bg-card p-4 shadow-sm">
            <p className="mono-label text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
              {t("The tuning")}
            </p>
            <div className="mt-2.5 space-y-1.5">
              <div className="rounded-xl border hairline bg-background px-3 py-2.5">
                <p className="text-[12.5px] font-medium text-foreground">
                  {t("Standing region")}
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-muted-foreground">
                  {t("Where you gather from — breathes with your presence")}
                </p>
                <select
                  value={identity.region ?? ""}
                  onChange={(e) => save({ region: e.target.value || null })}
                  aria-label={t("Standing region")}
                  className="mt-2 w-full rounded-lg border hairline bg-card px-2 py-1.5 text-[12px] text-foreground outline-none focus:border-[var(--hairline-hover)]"
                >
                  <option value="">{t("The open field — no region")}</option>
                  {REGIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.glyph} {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <Switch
                checked={identity.showRegion}
                onChange={(v) => save({ showRegion: v })}
                label={t("Show my region on my makings")}
                hint={t("Others see where your works rose, never more")}
                testId="gathering-setting-showregion"
              />
              <Switch
                checked={identity.radioAutoplay}
                onChange={(v) => save({ radioAutoplay: v })}
                label={t("Breathe the radio on arriving")}
                hint={t("The frequency radio begins when the field opens")}
                testId="gathering-setting-radioautoplay"
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
