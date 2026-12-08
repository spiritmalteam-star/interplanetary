"use client";

import { useEffect, useState } from "react";
import {
  BookHeart,
  CalendarDays,
  Fingerprint,
  Heart,
  HeartHandshake,
  MapPin,
  PencilLine,
  RefreshCcw,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";
import { useT } from "@/lib/i18n";
import { Switch } from "@/components/ui/switch";
import { regionName } from "@/lib/gathering";
import { FieldAvatar, FieldPanel, KindChip, timeAgo } from "./shared";
import {
  gatherHeaders,
  type GatheringIdentity,
  type GatheringSettings,
} from "./useGatheringIdentity";

/* ------------------------------------------------------------------ */
/*  THE PROFILE — a gatherer's standing in the field.                   */
/*                                                                      */
/*  Signed visitors wear their passage (the same name the landing       */
/*  holds); wanderers wear the astral name the field gave them and      */
/*  may re-weave it. The stats are honest arithmetic over real          */
/*  published work only. The settings keep the field kind: motion,      */
/*  radio autoplay, and whether your region is shown to others.         */
/* ------------------------------------------------------------------ */

interface ProfileStats {
  signalsPosted: number;
  resonancesReceived: number;
  resonancesGiven: number;
  regionsTouched: number;
  daysInField: number;
}

interface RecentSignal {
  id: string;
  kind: string;
  body: string;
  mediaType: string | null;
  region: string | null;
  resonanceCount: number;
  createdAt: string;
}

export default function GatheringProfile({
  open,
  onClose,
  identity,
  onRename,
  onBio,
  onSettings,
}: {
  open: boolean;
  onClose: () => void;
  identity: GatheringIdentity;
  onRename: (name?: string) => void;
  onBio: (bio: string) => void;
  onSettings: (next: Partial<GatheringSettings>) => void;
}) {
  const t = useT();
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [recent, setRecent] = useState<RecentSignal[]>([]);
  /* the bio draft follows the field's memory — adjusted during render
     (the React-blessed way to sync state when the room opens) */
  const [bioDraft, setBioDraft] = useState(identity.bio);
  const [prevBioKey, setPrevBioKey] = useState<string>("");
  const bioKey = `${open}|${identity.bio}`;
  if (bioKey !== prevBioKey) {
    setPrevBioKey(bioKey);
    if (open) setBioDraft(identity.bio);
  }
  const [nameDraft, setNameDraft] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [savingBio, setSavingBio] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void (async () => {
      try {
        const res = await fetch("/api/gathering/profile", {
          headers: gatherHeaders(identity.key),
          cache: "no-store",
        });
        if (!res.ok || !alive) return;
        const data = (await res.json()) as {
          stats: ProfileStats;
          recent: RecentSignal[];
        };
        if (!alive) return;
        setStats(data.stats);
        setRecent(data.recent);
      } catch {
        /* the field rests */
      }
    })();
    return () => {
      alive = false;
    };
  }, [open, identity.key]);

  const saveBio = async () => {
    setSavingBio(true);
    onBio(bioDraft.trim());
    await new Promise((r) => setTimeout(r, 250));
    setSavingBio(false);
    toast.success(t("Your words are kept."));
  };

  const saveName = () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    onRename(trimmed);
    setNameDraft("");
    setEditingName(false);
    toast.success(t("The field knows your new name."));
  };

  const resetIdentity = () => {
    try {
      window.localStorage.removeItem("gathering.key");
      window.localStorage.removeItem("gathering.name");
      window.localStorage.removeItem("gathering.bio");
      window.localStorage.removeItem("gathering.playlist");
      window.localStorage.removeItem("gathering.settings");
      window.location.reload();
    } catch {
      toast.error(t("The field could not let go — try again."));
    }
  };

  const statTiles: { icon: typeof Heart; label: string; value: number | null }[] = [
    { icon: BookHeart, label: t("Signals"), value: stats?.signalsPosted ?? null },
    { icon: Heart, label: t("Resonance received"), value: stats?.resonancesReceived ?? null },
    { icon: HeartHandshake, label: t("Resonance given"), value: stats?.resonancesGiven ?? null },
    { icon: MapPin, label: t("Regions touched"), value: stats?.regionsTouched ?? null },
    { icon: CalendarDays, label: t("Days in the field"), value: stats?.daysInField ?? null },
  ];

  return (
    <FieldPanel
      open={open}
      onClose={onClose}
      title={t("Your standing in the field")}
      subtitle={
        identity.signedIn
          ? t("Signed passage — the same self the landing holds")
          : t("A wandering soul — your name lives in your own browser")
      }
      testId="gathering-profile"
    >
      <div className="px-4 py-4">
        {/* ---------- the face ---------- */}
        <div className="flex items-start gap-3.5">
          <FieldAvatar seed={identity.avatarSeed} name={identity.name} size={56} />
          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex gap-1.5">
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveName()}
                  maxLength={60}
                  autoFocus
                  placeholder={identity.name}
                  data-testid="gathering-profile-name-input"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-white/10 bg-[rgba(10,7,18,0.9)] px-2.5 text-[13px] text-[#e6defa] placeholder:text-[#6f6588] outline-none focus:border-[#7c5cbf]"
                />
                <button
                  type="button"
                  onClick={saveName}
                  className="focus-glow h-8 rounded-lg bg-[#8b5cf6] px-3 text-[12px] font-medium text-white hover:bg-[#9d73f7]"
                >
                  {t("Keep")}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h3
                  className="truncate font-[family-name:Cinzel] text-[17px] font-semibold text-[#efe7fa]"
                  data-testid="gathering-profile-name"
                >
                  {identity.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  aria-label={t("Weave a new name")}
                  title={t("Weave a new name")}
                  data-testid="gathering-profile-rename"
                  className="gath-icon-btn size-7"
                >
                  <PencilLine className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
            <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-[#a79cc0]">
              {identity.signedIn ? (
                <>
                  <Fingerprint className="size-3 shrink-0" aria-hidden="true" />
                  {identity.email}
                </>
              ) : (
                <>
                  <RefreshCcw className="size-3 shrink-0" aria-hidden="true" />
                  {t("Anonymous wanderer · {days} days in the field", {
                    days: String(stats?.daysInField ?? 1),
                  })}
                </>
              )}
            </p>
            {identity.region && (
              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#8b5cf666] bg-[#8b5cf61f] px-2.5 py-[3px] text-[10.5px] text-[#cdb8ee]">
                <MapPin className="size-3" aria-hidden="true" />
                {regionName(identity.region) ?? identity.region}
              </span>
            )}
          </div>
        </div>

        {/* ---------- the words ---------- */}
        <div className="mt-4">
          <label
            htmlFor="gath-profile-bio"
            className="mb-1.5 block text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]"
          >
            {t("Your bio")}
          </label>
          <textarea
            id="gath-profile-bio"
            value={bioDraft}
            onChange={(e) => setBioDraft(e.target.value)}
            rows={3}
            maxLength={280}
            placeholder={t("What are you walking toward?")}
            data-testid="gathering-profile-bio"
            className="w-full resize-none rounded-xl border border-white/10 bg-[rgba(10,7,18,0.9)] px-3 py-2 text-[13px] leading-relaxed text-[#e6defa] placeholder:text-[#6f6588] outline-none focus:border-[#7c5cbf]"
          />
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-[10.5px] text-[#6f6588]">{bioDraft.length}/280</span>
            <button
              type="button"
              onClick={() => void saveBio()}
              disabled={savingBio || bioDraft.trim() === identity.bio.trim()}
              data-testid="gathering-profile-bio-save"
              className="focus-glow h-8 rounded-lg bg-[#8b5cf6] px-3.5 text-[12px] font-medium text-white transition-colors duration-200 hover:bg-[#9d73f7] disabled:opacity-40"
            >
              {t("Keep words")}
            </button>
          </div>
        </div>

        {/* ---------- the standing ---------- */}
        <div className="mt-4">
          <p className="mb-2 text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]">
            {t("Your standing")}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {statTiles.map(({ icon: Icon, label, value }) => (
              <div
                key={label}
                className="rounded-xl border border-white/10 bg-[rgba(255,255,255,0.045)] px-3 py-2.5"
              >
                <Icon className="size-3.5 text-[#a78bfa]" aria-hidden="true" />
                <p className="mt-1 text-[17px] font-semibold tabular-nums text-[#efe7fa]">
                  {value ?? "…"}
                </p>
                <p className="text-[10px] leading-tight text-[#8f84ab]">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ---------- the settings ---------- */}
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]">
            <Settings2 className="size-3.5" aria-hidden="true" />
            {t("Field settings")}
          </p>
          <div className="divide-y divide-white/8 rounded-xl border border-white/10 bg-[rgba(255,255,255,0.045)]">
            {(
              [
                {
                  key: "reduceMotion" as const,
                  label: t("Calm the field"),
                  hint: t("Still the drifting lights — kind to quiet eyes."),
                },
                {
                  key: "radioAutoplay" as const,
                  label: t("Radio greets me"),
                  hint: t("The station draws a transmission when you arrive."),
                },
                {
                  key: "showRegion" as const,
                  label: t("Show my region"),
                  hint: t("Others see where your light stands."),
                },
              ]
            ).map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#e6defa]">{row.label}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#8f84ab]">{row.hint}</p>
                </div>
                <Switch
                  checked={identity.settings[row.key]}
                  onCheckedChange={(v) => onSettings({ [row.key]: v })}
                  aria-label={row.label}
                />
              </div>
            ))}
          </div>
        </div>

        {/* ---------- the recent work ---------- */}
        {recent.length > 0 && (
          <div className="mt-4">
            <p className="mb-2 text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]">
              {t("Your recent signals")}
            </p>
            <div className="space-y-1.5">
              {recent.map((r) => (
                <div
                  key={r.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-white/10 bg-[rgba(255,255,255,0.03)] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <KindChip kind={r.kind} label={r.kind} />
                      {r.region && (
                        <span className="truncate text-[10.5px] text-[#8f84ab]">
                          {regionName(r.region)}
                        </span>
                      )}
                    </div>
                    {r.body && (
                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[#d9d1ee]">
                        {r.body}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="flex items-center gap-1 text-[11px] tabular-nums text-[#a79cc0]">
                      <Heart className="size-3 text-[#c4b5fd]" aria-hidden="true" />
                      {r.resonanceCount}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#6f6588]">{timeAgo(r.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ---------- the letting go ---------- */}
        <div className="mt-5 border-t border-white/8 pt-3.5">
          <button
            type="button"
            onClick={resetIdentity}
            data-testid="gathering-profile-reset"
            className="focus-glow text-[12px] text-[#b07c9c] transition-colors duration-200 hover:text-[#d99ab8]"
          >
            {t("Let the field forget me — new key, new name")}
          </button>
          <p className="mt-1.5 text-[10.5px] leading-relaxed text-[#6f6588]">
            {t(
              "Everything you carry in the gathering lives in your own browser until you publish it. The field holds no secrets about you."
            )}
          </p>
        </div>
      </div>
    </FieldPanel>
  );
}
