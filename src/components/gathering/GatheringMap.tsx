"use client";

import { useState } from "react";
import { Crosshair, MapPin, Sparkles } from "lucide-react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { FIELD_REGIONS } from "@/lib/gathering";
import { FieldPanel } from "./shared";
import type { GatheringIdentity } from "./useGatheringIdentity";

/* ------------------------------------------------------------------ */
/*  THE FIELD MAP — where the gatherer stands.                          */
/*                                                                      */
/*  The only map in the house lives here, inside the gathering: a       */
/*  constellation of the field's regions. Touch a region to read it,    */
/*  LOCALIZE your light into it, and INTENTIONALIZE it — leave the      */
/*  words you want the region to hold.                                  */
/* ------------------------------------------------------------------ */

export interface RegionDigest {
  id: string;
  name: string;
  online: number;
  intention: string | null;
}

export default function GatheringMap({
  open,
  onClose,
  identity,
  regions,
  onLocalize,
}: {
  open: boolean;
  onClose: () => void;
  identity: GatheringIdentity;
  regions: RegionDigest[];
  onLocalize: (region: string | null, intention?: string | null) => void;
}) {
  const t = useT();
  const [selected, setSelected] = useState<string | null>(identity.region);
  const [intentionText, setIntentionText] = useState("");

  const sel = regions.find((r) => r.id === selected) ?? null;
  const isMyRegion = selected && identity.region === selected;

  const localize = () => {
    if (!selected) return;
    const trimmed = intentionText.trim();
    onLocalize(selected, trimmed.length > 0 ? trimmed : undefined);
  };

  return (
    <FieldPanel
      open={open}
      onClose={onClose}
      title={t("The field map")}
      subtitle={t("Localize your light · intentionalize a region")}
      testId="gathering-map"
      wide
    >
      <div className="px-4 py-4">
        {/* the constellation itself */}
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0a0714] p-2">
          <svg
            viewBox="0 0 100 100"
            className="block w-full"
            role="img"
            aria-label={t("The field map")}
          >
            {/* the field's meridians — hairline arcs */}
            <ellipse cx="50" cy="50" rx="46" ry="44" className="gath-map-arc" />
            <ellipse cx="50" cy="50" rx="34" ry="30" className="gath-map-arc" />
            <ellipse cx="50" cy="50" rx="20" ry="16" className="gath-map-arc" />
            <line x1="4" y1="50" x2="96" y2="50" className="gath-map-arc" />
            <line x1="50" y1="6" x2="50" y2="94" className="gath-map-arc" />

            {/* the woven paths between neighboring regions */}
            {FIELD_REGIONS.map((r, i) => {
              const next = FIELD_REGIONS[(i + 1) % FIELD_REGIONS.length];
              return (
                <line
                  key={`path-${r.id}`}
                  x1={r.x}
                  y1={r.y}
                  x2={next.x}
                  y2={next.y}
                  className="gath-map-path"
                />
              );
            })}

            {/* the regions themselves */}
            {regions.map((r) => {
              const pos = FIELD_REGIONS.find((x) => x.id === r.id);
              if (!pos) return null;
              const mine = identity.region === r.id;
              const rad = 1.5 + Math.min(1.6, r.online * 0.22);
              return (
                <g
                  key={r.id}
                  onClick={() => setSelected(r.id)}
                  className="cursor-pointer"
                  data-testid={`gathering-region-${r.id}`}
                >
                  {mine && (
                    <circle cx={pos.x} cy={pos.y} r={rad + 2.4} className="gath-map-ring" />
                  )}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={rad}
                    className={cn(
                      "gath-map-dot",
                      r.online > 0 && "gath-map-dot-live",
                      selected === r.id && "gath-map-dot-sel"
                    )}
                  />
                  <text
                    x={pos.x}
                    y={pos.y - rad - 2.2}
                    textAnchor="middle"
                    className="gath-map-label"
                  >
                    {r.name}
                  </text>
                  {r.online > 0 && (
                    <text
                      x={pos.x}
                      y={pos.y + rad + 3.4}
                      textAnchor="middle"
                      className="gath-map-count"
                    >
                      {r.online}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* the region's own room */}
        {sel ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-[rgba(255,255,255,0.045)] p-4" data-testid="gathering-region-detail">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-[family-name:Cinzel] text-[15px] font-semibold text-[#efe7fa]">
                  {sel.name}
                </h3>
                <p className="mt-0.5 text-[11.5px] text-[#a79cc0]">
                  {sel.online > 0
                    ? t("{count} here right now", { count: sel.online })
                    : t("The region rests — be the first light in it.")}
                </p>
              </div>
              {identity.region === sel.id && (
                <span className="shrink-0 rounded-full border border-[#8b5cf666] bg-[#8b5cf61f] px-2.5 py-[3px] text-[10px] font-medium uppercase tracking-[0.14em] text-[#cdb8ee]">
                  {t("You stand here")}
                </span>
              )}
            </div>

            {sel.intention && (
              <div className="mt-3 rounded-xl border border-[#9c6cc44d] bg-[#9c6cc41f] px-3 py-2">
                <p className="text-[9.5px] uppercase tracking-[0.2em] text-[#a79cc0]">
                  {t("The region's intention")}
                </p>
                <p className="mt-1 font-[family-name:var(--font-literata)] text-[13px] italic text-[#e6defa]">
                  “{sel.intention}”
                </p>
              </div>
            )}

            {/* the intentionalize hand */}
            <div className="mt-3">
              <label
                htmlFor="gath-region-intention"
                className="mb-1.5 block text-[10.5px] uppercase tracking-[0.18em] text-[#8f84ab]"
              >
                {t("Set this region's intention")}
              </label>
              <textarea
                id="gath-region-intention"
                value={intentionText}
                onChange={(e) => setIntentionText(e.target.value)}
                rows={2}
                maxLength={140}
                placeholder={t("What should this land hold? (peace, courage, healing…)")}
                data-testid="gathering-region-intention"
                className="w-full resize-none rounded-xl border border-white/10 bg-[rgba(10,7,18,0.9)] px-3 py-2 text-[13px] leading-relaxed text-[#e6defa] placeholder:text-[#6f6588] outline-none focus:border-[#7c5cbf]"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={localize}
                  data-testid="gathering-localize"
                  className="focus-glow flex h-9 items-center gap-2 rounded-xl bg-[#8b5cf6] px-4 text-[12.5px] font-medium text-white transition-colors duration-200 hover:bg-[#9d73f7]"
                >
                  <Crosshair className="size-3.5" aria-hidden="true" />
                  {isMyRegion ? t("Update intention") : t("Localize here")}
                </button>
                {identity.region && (
                  <button
                    type="button"
                    onClick={() => onLocalize(null)}
                    data-testid="gathering-unlocalize"
                    className="focus-glow flex h-9 items-center gap-2 rounded-xl border border-white/12 px-4 text-[12.5px] text-[#b3a8cc] transition-colors duration-200 hover:border-white/30 hover:text-[#e6defa]"
                  >
                    <MapPin className="size-3.5" aria-hidden="true" />
                    {t("Leave my region")}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-white/10 bg-[rgba(255,255,255,0.045)] px-4 py-3.5">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-[#a78bfa]" aria-hidden="true" />
            <p className="text-[12.5px] leading-relaxed text-[#a79cc0]">
              {t(
                "Touch a region to read its weather — then localize your light into it and leave an intention the whole region can hold."
              )}
            </p>
          </div>
        )}

        {/* the roll of regions */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {regions.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelected(r.id)}
              className={cn(
                "flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-[11.5px] transition-colors duration-150",
                selected === r.id
                  ? "border-[#8b5cf666] bg-[#8b5cf61f] text-[#e6defa]"
                  : "border-white/10 bg-[rgba(255,255,255,0.03)] text-[#b3a8cc] hover:border-white/25"
              )}
            >
              <span className="truncate">{r.name}</span>
              {r.online > 0 && (
                <span className="shrink-0 rounded-full bg-[#8b5cf633] px-1.5 text-[10px] font-medium text-[#cdb8ee]">
                  {r.online}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </FieldPanel>
  );
}
