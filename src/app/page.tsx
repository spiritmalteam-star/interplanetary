import { redirect } from "next/navigation";
import FreshApp from "@/components/fresh/FreshApp";

/* THE ENTRANCE — the Mirror Mosaic (docs/founder-directives.md §1).
   The old long introduction (/?landing=1) now lives at /about. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  if (sp?.landing) redirect("/about");
  return <FreshApp />;
}
