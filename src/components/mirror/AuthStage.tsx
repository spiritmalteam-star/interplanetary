"use client";

import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft } from "lucide-react";
import { Dialog, DialogDescription, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/lib/i18n";

/** THE PASSAGE STAGE — sign in, register, recover and verify, all in ONE full-viewport room: futuristic and alive.
    An abyssal ground, a living cell of light above the title, bioluminescent cyan-green on every action, a glass plate for the
    form. No pictures (no PNG chrome): every shape is drawn by CSS, so it is light and crisp on any screen.
    The forms themselves are the PassageModal forms — this is only their room; its colours flow into them through the
    house variables (--lp-gold, --glass-bg, --hairline…), re-tuned inside .pa-stage. */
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
        <DialogPrimitive.Content data-testid="auth-stage" className="dark pa-stage pa-bio">
          <div className="pa-bio__field" aria-hidden="true" />
          <header className="pa-head">
            <button type="button" className="pa-bio__back" data-testid="auth-back" aria-label={t("Back")} onClick={() => onOpenChange(false)}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t("Back")}</span>
            </button>
          </header>
          <div className="pa-scroll nice-scroll">
            <div className="pa-plate pa-bio__plate">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="pa-bio__logo" src="/brand/logo.webp" alt="" aria-hidden="true" draggable={false} />
              <DialogTitle className="pa-bio__title">{title}</DialogTitle>
              {description && <DialogDescription className="pa-sub pa-bio__sub">{description}</DialogDescription>}
              {children}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
