"use client"

import * as React from "react"

import { CrystalSwitch } from "@/components/ui/crystal-switch"

/* The legacy Radix-shaped Switch now wears the crystal skin: same
   controlled/uncontrolled contract (checked, defaultChecked,
   onCheckedChange), native switch role, visible On/Off text. */
type SwitchProps = Omit<React.ComponentProps<"button">, "onChange" | "role"> & {
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (next: boolean) => void
}

function Switch({ checked, defaultChecked = false, onCheckedChange, ...props }: SwitchProps) {
  const [inner, setInner] = React.useState(defaultChecked)
  const controlled = checked !== undefined
  const value = controlled ? checked : inner
  return (
    <CrystalSwitch
      {...props}
      checked={value}
      onCheckedChange={(next) => {
        if (!controlled) setInner(next)
        onCheckedChange?.(next)
      }}
    />
  )
}

export { Switch }
