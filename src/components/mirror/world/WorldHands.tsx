"use client";

/* THE WORLD'S HANDS — history, a fresh page and the theme, standing inside the crystal frame beside the configuration jewel. History and the fresh page
   belong to the chat surface the world speaks through (omitted when the room's own engine already carries them). */

import { useState, type ReactNode } from "react";
import { History, Plus } from "lucide-react";
import { useT } from "@/lib/i18n";
import { useMirror } from "@/lib/mirror-store";
import type { ChatSurface } from "@/lib/chat-archive";
import { ChatHistoryPanel } from "../ChatHistoryPanel";
import { ThemeToggle } from "../ThemeToggle";

export function WorldHands({ surface, children }: { surface?: ChatSurface; children: ReactNode }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <div className="cw-hands">
      {surface && (
        <>
          <button type="button" className="cw-tool" onClick={() => setOpen(true)} aria-label={t("Your conversations")} title={t("Your conversations")} data-testid="cw-history">
            <History className="size-5" aria-hidden="true" />
          </button>
          <button type="button" className="cw-tool" onClick={() => useMirror.getState().newChat(surface)} aria-label={t("Begin a new conversation")} title={t("Begin a new conversation")} data-testid="cw-newchat">
            <Plus className="size-5" aria-hidden="true" />
          </button>
        </>
      )}
      <ThemeToggle />
      {children}
      {surface && <ChatHistoryPanel surface={surface} open={open} onClose={() => setOpen(false)} />}
    </div>
  );
}
