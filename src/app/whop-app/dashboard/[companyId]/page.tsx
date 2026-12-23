import { whopConfig } from "@/lib/server/payments/whop/config";
import { WhopAppDashboard } from "@/components/whop/WhopAppDashboard";
import { WhopAppNote } from "@/components/whop/WhopAppNote";

/* Whop's Dashboard view: /whop-app/dashboard/[companyId] — for admins of the Reflect Me business (the API checks Whop's access level). */
export const dynamic = "force-dynamic";

export default async function WhopDashboard({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  if (!whopConfig().appEnabled) return <WhopAppNote kind="closed" />;
  return <WhopAppDashboard companyId={companyId} />;
}
