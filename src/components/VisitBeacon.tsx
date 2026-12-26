"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/* one page opened → one count (/api/visit). No cookie, nothing kept in the browser, and the page itself is not sent. */
export function VisitBeacon() {
  const path = usePathname();
  useEffect(() => {
    void fetch("/api/visit", { method: "POST", keepalive: true }).catch(() => undefined);
  }, [path]);
  return null;
}
