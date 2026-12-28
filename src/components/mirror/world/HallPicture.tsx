import { HALLS, HALL_MEDIA } from "@/lib/orb/hall-geometry";

const light = (webp: string) => webp.replace(/\.webp$/, ".avif");

/** THE CRYSTAL HALL — one of three pictures for the screen's shape; AVIF (about 40% lighter) where the browser reads it, WebP elsewhere */
export function HallPicture({ dark = false }: { dark?: boolean }) {
  const of = (h: (typeof HALLS)[keyof typeof HALLS]) => (dark ? h.dark : h.src);
  return (
    <picture className="rc-bg-pic" aria-hidden="true">
      <source media={HALL_MEDIA.wide} type="image/avif" srcSet={light(of(HALLS.wide))} />
      <source media={HALL_MEDIA.wide} srcSet={of(HALLS.wide)} />
      <source media={HALL_MEDIA.square} type="image/avif" srcSet={light(of(HALLS.square))} />
      <source media={HALL_MEDIA.square} srcSet={of(HALLS.square)} />
      <source type="image/avif" srcSet={light(of(HALLS.tall))} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="rc-bg" src={of(HALLS.tall)} alt="" draggable={false} fetchPriority="high" />
    </picture>
  );
}
