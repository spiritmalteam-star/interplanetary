"use client";

import { MercuryField } from "./world/MercuryField";
import type { CSSProperties, ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogDescription, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { worldBg } from "@/lib/mirror/crystal-worlds";
import { useT } from "@/lib/i18n";

/** THE PASSAGE STAGE — sign in, register, recover and verify all stand in ONE full-viewport crystalline scene:
    the Back jewel returns, the title is the real heading, and the form sits on a quiet night plate (never cream).
    The forms themselves are the existing PassageModal forms — this is only their room. */
export function AuthStage({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
      <DialogPrimitive.Content
        data-testid="auth-stage"
        className="dark pa-stage"
        style={worldBg("auth") as CSSProperties}
      >
        <div className="pa-scene" aria-hidden="true" />
        <MercuryField variant="scene" className="cw-mercury" />
        <header className="pa-head">
          <button type="button" className="pa-back" data-testid="auth-back" aria-label={t("Back")} onClick={() => onOpenChange(false)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/crystal-world/final/nav/back.webp" alt="" aria-hidden="true" draggable={false} />
          </button>
          <DialogTitle className="pa-title">{title}</DialogTitle>
        </header>
        <div className="pa-scroll nice-scroll">
          <div className="pa-plate">
            {description && <DialogDescription className="pa-sub">{description}</DialogDescription>}
            {children}
          </div>
        </div>
      </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
