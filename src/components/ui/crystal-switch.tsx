"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n"

/* THE CRYSTAL SWITCH — one native-role switch for every real setting.
   The skin is the track; the label is real text ("On" / "Off"), never
   colour alone; the hit target is the whole button (≥44px tall). */
type CrystalSwitchProps = Omit<
  React.ComponentProps<"button">,
  "onChange" | "role" | "aria-checked"
> & {
  checked: boolean
  onCheckedChange?: (next: boolean) => void
  /** a pending write — the switch holds still and says so */
  pending?: boolean
}

function CrystalSwitchFace({ on, pending }: { on: boolean; pending?: boolean }) {
  const t = useT()
  return (
    <span
      aria-hidden="true"
      data-state={on ? "on" : "off"}
      data-pending={pending ? "true" : undefined}
      className="cx-switch-face"
    >
      <span className="cx-switch-word">{on ? t("On") : t("Off")}</span>
    </span>
  )
}

function CrystalSwitch({
  checked,
  onCheckedChange,
  pending,
  disabled,
  className,
  children,
  ...props
}: CrystalSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-busy={pending || undefined}
      disabled={disabled || pending}
      data-slot="crystal-switch"
      data-state={checked ? "checked" : "unchecked"}
      onClick={(e) => {
        props.onClick?.(e)
        if (!e.defaultPrevented) onCheckedChange?.(!checked)
      }}
      className={cn("cx-switch", className)}
      {...props}
    >
      {children}
      <CrystalSwitchFace on={checked} pending={pending} />
    </button>
  )
}

export { CrystalSwitch, CrystalSwitchFace }
