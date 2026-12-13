"use client";

/* THE SCOPES' OWN HANDS (founder, 2026-12-13) — a small instrument inside the writing bar of three scopes:
   · BOOK: a magic wand → the reader's age, category, depth, narration voice, length and form, with the price before writing
   · AKASHIC: a time machine → epoch, millennium, year and day: the lens turns to that moment
   · AETHER: the sound panel → genre, civilisation, lyrics or none, the vocal and the length, with the price of a song
   The choices are kept on this device and ride with every message of that scope. */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { History, Music2, Wand2, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useScopeTune } from "@/lib/orb/scope-tune-store";
import {
  AE_CIVS,
  AE_GENRES,
  AE_COUNTS,
  AE_VOCALS,
  AK_EPOCHS,
  AK_MILLENNIA,
  BOOK_AGES,
  BOOK_CATEGORIES,
  BOOK_DEPTHS,
  BOOK_FORMS,
  BOOK_LENGTHS,
  BOOK_VOICES,
  bookStepCredits,
  bookTotalCredits,
  type Opt,
  type TuneScope,
} from "@/lib/orb/scope-tune";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function Field({ label, value, options, onChange, testId }: { label: string; value: string; options: Opt[]; onChange: (v: string) => void; testId: string }) {
  const t = useT();
  return (
    <label className="st-field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId}>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {t(o.label)}
          </option>
        ))}
      </select>
    </label>
  );
}

function BookPanel() {
  const t = useT();
  const tune = useScopeTune((s) => s.tunes.book);
  const set = useScopeTune((s) => s.set);
  const [priceOpen, setPriceOpen] = useState(false);
  const step = bookStepCredits(tune);
  const total = bookTotalCredits(tune);
  return (
    <>
      <div className="st-grid">
        <Field label={t("Reader's age")} value={tune.age} options={BOOK_AGES} onChange={(v) => set("book", { age: v })} testId="st-age" />
        <Field label={t("Category")} value={tune.category} options={BOOK_CATEGORIES} onChange={(v) => set("book", { category: v })} testId="st-category" />
        <Field label={t("Depth")} value={tune.depth} options={BOOK_DEPTHS} onChange={(v) => set("book", { depth: v })} testId="st-depth" />
        <Field label={t("Narration voice")} value={tune.voice} options={BOOK_VOICES} onChange={(v) => set("book", { voice: v })} testId="st-voice" />
        <Field label={t("Length")} value={tune.pages} options={BOOK_LENGTHS} onChange={(v) => set("book", { pages: v })} testId="st-pages" />
        <Field label={t("Type")} value={tune.form} options={BOOK_FORMS} onChange={(v) => set("book", { form: v })} testId="st-form" />
      </div>
      <button type="button" className="st-price-btn" onClick={() => setPriceOpen((o) => !o)} aria-expanded={priceOpen} data-testid="st-price">
        {t("Price")} · {t("about {n} credits for the whole book", { n: total })}
      </button>
      {priceOpen && (
        <div className="st-price" data-testid="st-price-note">
          <p>{t("Every two pages: {n} credits.", { n: step })}</p>
          <p>{t("More depth, more pages, an older reader and richer types (comic or picture book) use more credits; a light tale for a young reader uses fewer.")}</p>
          <p className="st-fine">{t("You pay only for the pages written: stop whenever you wish.")}</p>
        </div>
      )}
    </>
  );
}

function AkashicPanel({ onEngage }: { onEngage: () => void }) {
  const t = useT();
  const tune = useScopeTune((s) => s.tunes.akashic);
  const set = useScopeTune((s) => s.set);
  const [day, month] = tune.date ? tune.date.split("-") : ["", ""];
  const setDate = (d: string, m: string) => set("akashic", { date: d && m ? `${d.padStart(2, "0")}-${m.padStart(2, "0")}` : "" });
  return (
    <div className="st-machine">
      <div className="st-dial">
        <Field label={t("Epoch")} value={tune.epoch} options={AK_EPOCHS} onChange={(v) => set("akashic", { epoch: v })} testId="st-epoch" />
        <Field label={t("Millennium")} value={tune.millennium} options={AK_MILLENNIA} onChange={(v) => set("akashic", { millennium: v })} testId="st-millennium" />
      </div>
      <div className="st-dial st-dial--year">
        <label className="st-field">
          <span>{t("Year")}</span>
          <input inputMode="numeric" placeholder="—" value={tune.year} onChange={(e) => set("akashic", { year: e.target.value.replace(/[^0-9]/g, "").slice(0, 6) })} data-testid="st-year" />
        </label>
        <div className="st-era" role="group" aria-label={t("Era")}>
          {(["BCE", "CE"] as const).map((e) => (
            <button key={e} type="button" aria-pressed={tune.era === e} onClick={() => set("akashic", { era: e })}>
              {t(e)}
            </button>
          ))}
        </div>
      </div>
      <div className="st-dial">
        <label className="st-field">
          <span>{t("Day")}</span>
          <select value={day ? String(Number(day)) : ""} onChange={(e) => setDate(e.target.value, month || "1")} data-testid="st-day">
            <option value="">—</option>
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i} value={String(i + 1)}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <label className="st-field">
          <span>{t("Month")}</span>
          <select value={month ? String(Number(month)) : ""} onChange={(e) => setDate(day || "1", e.target.value)} data-testid="st-month">
            <option value="">—</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={String(i + 1)}>
                {t(m)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="st-machine__foot">
        <button type="button" className="st-reset" onClick={() => set("akashic", { epoch: "any", millennium: "any", year: "", era: "CE", date: "" })}>
          {t("Return to now")}
        </button>
        <button type="button" className="st-engage" onClick={onEngage} data-testid="st-engage">
          {t("Focus the lens")}
        </button>
      </div>
    </div>
  );
}

function AetherPanel() {
  const t = useT();
  const tune = useScopeTune((s) => s.tunes.aether);
  const set = useScopeTune((s) => s.set);
  const [perSong, setPerSong] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    void fetch("/api/music/quote", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { perTrack?: number }) => live && typeof d.perTrack === "number" && setPerSong(d.perTrack))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return (
    <>
      <div className="st-grid">
        <Field label={t("Genre")} value={tune.genre} options={AE_GENRES} onChange={(v) => set("aether", { genre: v })} testId="st-genre" />
        <Field label={t("Civilisation")} value={tune.civ} options={AE_CIVS} onChange={(v) => set("aether", { civ: v })} testId="st-civ" />
        <label className="st-field">
          <span>{t("Lyrics")}</span>
          <select value={tune.lyrics ? "yes" : "no"} onChange={(e) => set("aether", { lyrics: e.target.value === "yes" })} data-testid="st-lyrics">
            <option value="no">{t("Instrumental")}</option>
            <option value="yes">{t("With lyrics")}</option>
          </select>
        </label>
        <Field label={t("Vocal")} value={tune.vocal} options={AE_VOCALS} onChange={(v) => set("aether", { vocal: v })} testId="st-vocal" />
        <Field label={t("Songs")} value={tune.count} options={AE_COUNTS} onChange={(v) => set("aether", { count: v })} testId="st-count" />
      </div>
      <p className="st-fine">
        {perSong !== null
          ? tune.count === "1"
            ? t("Each song: {n} credits.", { n: perSong })
            : t("{c} songs: {n} credits ({p} each).", { c: Number(tune.count), n: perSong * Number(tune.count), p: perSong })
          : t("Each song is priced before it is made.")}{" "}
        {tune.count === "1" ? t("Write what the song should carry, and the Mirror composes it here.") : t("One vibe, every song different: the first plays as soon as it is ready, and the rest follow one by one.")}
      </p>
    </>
  );
}

const ICON = { book: Wand2, akashic: History, aether: Music2 } as const;
const NAME = { book: "The book's wand", akashic: "The time machine", aether: "The sound panel" } as const;

export function ScopeTuner({ scope }: { scope: TuneScope }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const hydrate = useScopeTune((s) => s.hydrate);
  useEffect(() => hydrate(), [hydrate]);
  const ak = useScopeTune((s) => s.tunes.akashic);
  const set = useScopeTune((s) => s.set);
  const focused = scope === "akashic" && (ak.epoch !== "any" || ak.millennium !== "any" || ak.year || ak.date);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  useEffect(() => setOpen(false), [scope]);
  const Icon = ICON[scope];
  const focusText = focused
    ? [
        ak.epoch !== "any" ? t(AK_EPOCHS.find((o) => o.id === ak.epoch)?.label ?? "") : "",
        ak.millennium !== "any" ? t(AK_MILLENNIA.find((o) => o.id === ak.millennium)?.label ?? "") : "",
        ak.year ? `${ak.year} ${t(ak.era)}` : "",
        ak.date ? ak.date.split("-").map(Number).join(" / ") : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <>
      {focused && !open && (
        <span className="st-focus" data-testid="st-focus" title={focusText}>
          <History aria-hidden="true" />
          <span>{focusText}</span>
          <button type="button" onClick={() => set("akashic", { epoch: "any", millennium: "any", year: "", era: "CE", date: "" })} aria-label={t("Return to now")}>
            <X aria-hidden="true" />
          </button>
        </span>
      )}
      <button
        ref={btnRef}
        type="button"
        className="st-btn"
        data-scope={scope}
        data-on={focused ? "true" : undefined}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t(NAME[scope])}
        title={t(NAME[scope])}
        data-testid={`st-open-${scope}`}
      >
        <Icon aria-hidden="true" />
      </button>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="st-layer" onClick={() => setOpen(false)}>
            <div className="st-panel" data-scope={scope} role="dialog" aria-label={t(NAME[scope])} onClick={(e) => e.stopPropagation()} data-testid="st-panel">
              <header className="st-head">
                <Icon aria-hidden="true" />
                <h2>{t(NAME[scope])}</h2>
                <button type="button" className="st-x" onClick={() => setOpen(false)} aria-label={t("Close")}>
                  <X aria-hidden="true" />
                </button>
              </header>
              {scope === "book" && <BookPanel />}
              {scope === "akashic" && <AkashicPanel onEngage={() => setOpen(false)} />}
              {scope === "aether" && <AetherPanel />}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
