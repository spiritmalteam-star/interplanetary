"use client";

/* THE WORLD'S HANDS — history and a fresh page now live inside the Configuration jewel's tray (with the theme, sound and full screen), so the
   frame's top edge carries only Back, Configuration and Expand. This wrapper tells the shared tray which conversations the room speaks through and
   owns the history panel. It is omitted for rooms whose own engine already carries them. */

import { useMemo, useState, type ReactNode } from "react";
import { useMirror } from "@/lib/mirror-store";
import type { ChatSurface } from "@/lib/chat-archive";
import { ChromeContext } from "../landing/CrystalChrome";
import { ChatHistoryPanel } from "../ChatHistoryPanel";

export function WorldHands({ surface, children }: { surface?: ChatSurface; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo(
    () => (surface ? { surface, openHistory: () => setOpen(true), newChat: () => useMirror.getState().newChat(surface) } : {}),
    [surface],
  );
  return (
    <ChromeContext.Provider value={value}>
      <div className="cw-hands">{children}</div>
      {surface && <ChatHistoryPanel surface={surface} open={open} onClose={() => setOpen(false)} />}
    </ChromeContext.Provider>
  );
}
