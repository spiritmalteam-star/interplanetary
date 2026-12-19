"use client";

/* YOUR CONVERSATIONS (founder, 2026-12-13) — the new history of the hall: every conversation with the central Mirror and with each
   scope, kept automatically. Signed in: in the visitor's account, on every device. As a guest: on this device only.
   Open one to return to it; start a new one; remove any. Nothing here is ever read to feed the Mirror. */

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { History, MessageSquarePlus, Search, Trash2, X } from "lucide-react";
import { useT } from "@/lib/i18n";
import { MINI_BY_KEY, type MiniMirrorKey } from "@/lib/mirror/mini-mirrors";
import { listShelf, removeShelf, SHELF_EVENT, signedIn, type ShelfSummary } from "@/lib/orb/hall-shelf";

function dayGroup(iso: string): "Today" | "Yesterday" | "This week" | "Earlier" {
  const d = new Date(iso);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = d.getTime();
  if (t >= start) return "Today";
  if (t >= start - 86_400_000) return "Yesterday";
  if (t >= start - 6 * 86_400_000) return "This week";
  return "Earlier";
}

export function HallHistoryButton({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  return (
    <button type="button" className="mq-tool" onClick={onOpen} aria-label={t("Your conversations")} title={t("Your conversations")} data-testid="hh-open">
      <History aria-hidden="true" />
    </button>
  );
}

export function HallHistory({
  open,
  onClose,
  onPick,
  onNew,
  current,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (id: string) => void;
  onNew: () => void;
  current: string | null;
}) {
  const t = useT();
  const [items, setItems] = useState<ShelfSummary[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!open) return;
    let live = true;
    const load = () => void listShelf("chats").then((x) => live && setItems(x));
    load();
    window.addEventListener(SHELF_EVENT, load);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      live = false;
      window.removeEventListener(SHELF_EVENT, load);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = (items ?? []).filter((it) => !needle || it.title.toLowerCase().includes(needle));
    const out: { name: ReturnType<typeof dayGroup>; items: ShelfSummary[] }[] = [];
    for (const it of list) {
      const g = dayGroup(it.updatedAt);
      const last = out[out.length - 1];
      if (last && last.name === g) last.items.push(it);
      else out.push({ name: g, items: [it] });
    }
    return out;
  }, [items, q]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="hh-layer" onClick={onClose}>
      <aside className="hh" role="dialog" aria-label={t("Your conversations")} onClick={(e) => e.stopPropagation()} data-testid="hh">
        <header className="hh-head">
          <History aria-hidden="true" />
          <h2>{t("Your conversations")}</h2>
          <button type="button" className="hh-x" onClick={onClose} aria-label={t("Close")}>
            <X aria-hidden="true" />
          </button>
        </header>
        <button type="button" className="hh-new" onClick={onNew} data-testid="hh-new">
          <MessageSquarePlus aria-hidden="true" />
          {t("New conversation")}
        </button>
        <label className="hh-search">
          <Search aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search your conversations")} aria-label={t("Search your conversations")} />
        </label>
        <div className="hh-list nice-scroll">
          {items === null && <p className="hh-note">{t("Opening…")}</p>}
          {items?.length === 0 && <p className="hh-note">{t("Your conversations will be kept here.")}</p>}
          {groups.map((g) => (
            <section key={g.name}>
              <h3>{t(g.name)}</h3>
              <ul>
                {g.items.map((it) => {
                  const m = it.scope !== "mirror" ? MINI_BY_KEY[it.scope as MiniMirrorKey] : null;
                  return (
                    <li key={it.id} data-on={it.id === current ? "true" : undefined}>
                      <button type="button" className="hh-item" onClick={() => onPick(it.id)}>
                        <span className="hh-item__t">{it.title}</span>
                        <span className="hh-item__s" style={m ? { color: m.accent } : undefined}>
                          {m ? t(m.name) : t("The Mirror")}
                        </span>
                      </button>
                      <button type="button" className="hh-del" onClick={() => void removeShelf("chats", it.id)} aria-label={t("Delete")} title={t("Delete")}>
                        <Trash2 aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        <p className="hh-foot">{signedIn() ? t("Kept in your account, on every device, until you delete them.") : t("Kept on this device only. Sign in to keep them on every device.")}</p>
      </aside>
    </div>,
    document.body
  );
}
