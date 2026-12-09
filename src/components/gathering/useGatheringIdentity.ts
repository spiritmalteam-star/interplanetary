"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_SETTINGS,
  getLocalBio,
  getLocalSettings,
  localAstralName,
  localGatheringKey,
  renameAstralSelf,
  setLocalAstralName,
  setLocalBio,
  setLocalSettings,
  type GatheringSettings,
} from "@/lib/gathering";

/* ------------------------------------------------------------------ */
/*  THE GATHERER'S IDENTITY — one steady self across the field.         */
/*                                                                      */
/*  A signed visitor wears their passage (the same name the landing     */
/*  profile holds); a wanderer wears the astral name their own          */
/*  browser keeps. Both carry one client key, one avatar gradient,      */
/*  one region, one intention.                                          */
/* ------------------------------------------------------------------ */

export interface GatheringIdentity {
  key: string;
  signedIn: boolean;
  email: string | null;
  name: string;
  avatarSeed: string;
  region: string | null;
  intention: string | null;
  bio: string;
  settings: GatheringSettings;
  loaded: boolean;
}

export function gatherHeaders(key: string): HeadersInit {
  return { "Content-Type": "application/json", "x-gathering-key": key };
}

export function useGatheringIdentity() {
  const [identity, setIdentity] = useState<GatheringIdentity>({
    key: "anon:unknown",
    signedIn: false,
    email: null,
    name: "Astra the Wanderer",
    avatarSeed: "1",
    region: null,
    intention: null,
    bio: "",
    settings: DEFAULT_SETTINGS,
    loaded: false,
  });
  const keyRef = useRef("anon:unknown");

  useEffect(() => {
    let alive = true;
    const boot = async () => {
      const key = localGatheringKey();
      keyRef.current = key;
      /* the passage — does this browser hold a signed visitor? */
      let me: { email: string; name: string | null } | null = null;
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = (await res.json()) as {
          user: { email: string; name: string | null } | null;
        };
        if (data.user && !data.user.email.startsWith("anon:")) me = data.user;
      } catch {
        me = null;
      }

      /* the field's own memory of this gatherer */
      let presence: {
        region: string | null;
        intention: string | null;
        bio: string | null;
        settings: GatheringSettings | null;
        avatarSeed: string | null;
        displayName: string | null;
      } | null = null;
      try {
        const res = await fetch("/api/gathering/profile", {
          headers: gatherHeaders(key),
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as {
            signedIn: boolean;
            displayName: string | null;
            avatarSeed: string;
            region: string | null;
            intention: string | null;
            bio: string | null;
            settings: GatheringSettings | null;
          };
          presence = {
            region: data.region,
            intention: data.intention,
            bio: data.bio,
            settings: data.settings,
            avatarSeed: data.avatarSeed,
            displayName: data.displayName,
          };
        }
      } catch {
        presence = null;
      }

      if (!alive) return;

      const signedIn = !!me;
      const name = signedIn
        ? (me!.name?.trim() || me!.email.split("@")[0] || "Wanderer")
        : localAstralName(key);
      const bio = presence?.bio ?? getLocalBio();
      const settings = {
        ...getLocalSettings(),
        ...(presence?.settings ?? {}),
      } as GatheringSettings;

      setIdentity({
        key,
        signedIn,
        email: me?.email ?? null,
        name,
        avatarSeed: presence?.avatarSeed ?? (signedIn ? `user-${me!.email}` : key),
        region: presence?.region ?? null,
        intention: presence?.intention ?? null,
        bio,
        settings,
        loaded: true,
      });
    };
    void boot();
    return () => {
      alive = false;
    };
  }, []);

  /* ---------- the actions — each one remembers itself ---------- */

  const patchPresence = useCallback(
    async (patch: Record<string, unknown>) => {
      try {
        await fetch("/api/gathering/profile", {
          method: "PATCH",
          headers: gatherHeaders(keyRef.current),
          body: JSON.stringify(patch),
        });
      } catch {
        /* the field rests — the local memory still holds */
      }
    },
    []
  );

  const rename = useCallback(
    (newName?: string) => {
      setIdentity((prev) => {
        const name =
          newName?.trim() ||
          (prev.signedIn ? prev.name : renameAstralSelf(prev.key));
        if (newName?.trim() && !prev.signedIn) setLocalAstralName(newName.trim());
        void patchPresence({ displayName: name, avatarSeed: prev.avatarSeed });
        return { ...prev, name };
      });
    },
    [patchPresence]
  );

  const setBio = useCallback(
    (bio: string) => {
      setLocalBio(bio);
      setIdentity((prev) => ({ ...prev, bio }));
      void patchPresence({ bio });
    },
    [patchPresence]
  );

  const setSettings = useCallback(
    (next: Partial<GatheringSettings>) => {
      setIdentity((prev) => {
        const settings = { ...prev.settings, ...next };
        setLocalSettings(settings);
        void patchPresence({ settings });
        return { ...prev, settings };
      });
    },
    [patchPresence]
  );

  const localize = useCallback(
    async (region: string | null, intention?: string | null) => {
      setIdentity((prev) => ({
        ...prev,
        region,
        intention: intention === undefined ? prev.intention : intention,
      }));
      try {
        await fetch("/api/gathering/presence", {
          method: "POST",
          headers: gatherHeaders(keyRef.current),
          body: JSON.stringify({
            displayName: identity.name,
            avatarSeed: identity.avatarSeed,
            region,
            ...(intention !== undefined ? { intention } : {}),
            settings: identity.settings,
          }),
        });
      } catch {
        /* the field rests */
      }
    },
    [identity.name, identity.avatarSeed, identity.settings]
  );

  const actions = useMemo(
    () => ({ rename, setBio, setSettings, localize }),
    [rename, setBio, setSettings, localize]
  );

  return { identity, actions };
}
