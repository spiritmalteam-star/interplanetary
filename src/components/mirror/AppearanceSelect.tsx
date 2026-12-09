"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useT } from "@/lib/i18n";

/* THE APPEARANCE SELECT — Night (deep space) or Pearl (daylight), a
   real select, the same law as the old light hand: the choice rides
   the visit, and the class on <html> is what the room reads. */
export function AppearanceSelect({
  id,
  testId = "appearance-select",
  className,
}: {
  id?: string;
  testId?: string;
  className?: string;
}) {
  const { setTheme, resolvedTheme } = useTheme();
  const t = useT();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const value = mounted ? (resolvedTheme === "light" ? "light" : "dark") : "dark";
  return (
    <select
      id={id}
      value={value}
      data-testid={testId}
      aria-label={t("Appearance")}
      onChange={(e) => {
        const next = e.target.value === "light" ? "light" : "dark";
        const root = document.documentElement;
        root.classList.add("theme-anim");
        setTheme(next);
        try {
          window.sessionStorage.setItem("mirror-entity-realm-session", next);
        } catch {
          /* the visit keeps no memory — the class still carries */
        }
        window.setTimeout(() => root.classList.remove("theme-anim"), 560);
      }}
      className={"cx-field w-full text-[14px] sm:w-[260px] " + (className ?? "")}
    >
      <option value="dark">{t("Night")}</option>
      <option value="light">{t("Pearl")}</option>
    </select>
  );
}
