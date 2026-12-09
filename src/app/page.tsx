import { redirect } from "next/navigation";
import FreshApp from "@/components/fresh/FreshApp";
import { Mosaic } from "@/components/universe/Mosaic";

/* THE ENTRANCE — the Mirror Mosaic (docs/founder-directives.md §1), server-rendered so it is
   visible at once on every device. The long introduction (/?landing=1) lives at /about. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  if (sp?.landing) redirect("/about");
  return (
    <FreshApp>
      <Mosaic />
    </FreshApp>
  );
}
