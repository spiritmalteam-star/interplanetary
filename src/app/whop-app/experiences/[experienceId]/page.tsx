import { headers } from "next/headers";
import { whopConfig } from "@/lib/server/payments/whop/config";
import { appStatus, whopViewer } from "@/lib/server/whop/app";
import { WhopAppHome } from "@/components/whop/WhopAppHome";
import { WhopAppNote } from "@/components/whop/WhopAppNote";

/* Whop's Experience view: /whop-app/experiences/[experienceId]. The viewer is whoever Whop's signed token names; the Mirror is free to
   enter for everyone, so no membership is required to see this page — only to receive a membership's credits and categories. */
export const dynamic = "force-dynamic";

export default async function WhopExperience({ params }: { params: Promise<{ experienceId: string }> }) {
  await params; // the experience id is Whop's; the Mirror is the same for every experience of the Reflect Me business
  const c = whopConfig();
  if (!c.appEnabled) return <WhopAppNote kind="closed" />;
  const v = whopViewer(await headers());
  if (!v.ok) return <WhopAppNote kind="outside" />;
  const status = await appStatus(v.whopUserId);
  return <WhopAppHome initial={status} appId={c.appId} />;
}
