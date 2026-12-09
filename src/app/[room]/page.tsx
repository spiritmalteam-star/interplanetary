import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FreshApp from "@/components/fresh/FreshApp";
import { RoomView } from "@/components/universe/RoomView";
import { ROUTE_SLUGS, roomByRoute } from "@/lib/universe";
import { isOpen } from "@/lib/universe/flags";

export const dynamicParams = false;
export function generateStaticParams() {
  return ROUTE_SLUGS.map((room) => ({ room }));
}
export async function generateMetadata({ params }: { params: Promise<{ room: string }> }): Promise<Metadata> {
  const r = roomByRoute((await params).room);
  return { title: r ? `${r.name} · ReflectMe` : "ReflectMe" };
}
export default async function Page({ params }: { params: Promise<{ room: string }> }) {
  const room = roomByRoute((await params).room);
  if (!room || !isOpen(room.id)) notFound();
  return (
    <FreshApp>
      <RoomView room={room} />
    </FreshApp>
  );
}
