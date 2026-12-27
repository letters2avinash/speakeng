import { BRAND } from "@/lib/config/site";

/** Logo: uses the placeholder SVG until the real Preptician logo is added. */
export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={BRAND.logoPath} alt="" width={32} height={32} className={className} />;
}
