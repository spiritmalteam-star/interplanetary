import { whopConfig } from "@/lib/server/payments/whop/config";
import { publicAppView } from "@/lib/server/whop/app";
import { WhopAppHome } from "@/components/whop/WhopAppHome";
import { WhopAppNote } from "@/components/whop/WhopAppNote";

/* Whop's Discover view: /whop-app/discover — public; what ReflectMe is, its plans and categories, and the door to the Mirror. */
export const dynamic = "force-dynamic";

export default async function WhopDiscover() {
  const c = whopConfig();
  if (!c.appEnabled) return <WhopAppNote kind="closed" />;
  return <WhopAppHome initial={await publicAppView()} appId={c.appId} mode="discover" />;
}
