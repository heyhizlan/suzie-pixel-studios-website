import type { ImageDTO } from "@/server/catalog";
import { cx } from "@/lib/util";

const set = (im: ImageDTO, fmt: string) => im.variants.filter((v) => v.fmt === fmt).sort((a, b) => a.w - b.w).map((v) => `${v.url} ${v.w}w`).join(", ");
export function Picture({ image, sizes, alt, priority, className, style }: { image: ImageDTO; sizes: string; alt?: string; priority?: boolean; className?: string; style?: React.CSSProperties }) {
  const avif = set(image, "avif"), webp = set(image, "webp");
  const small = image.variants.find((v) => v.fmt === "webp" && v.w >= 900) ?? image.variants.filter((v) => v.fmt === "webp").at(-1);
  return (
    <picture className="contents">
      {avif && <source type="image/avif" srcSet={avif} sizes={sizes} />}
      {webp && <source type="image/webp" srcSet={webp} sizes={sizes} />}
      <img src={small?.url ?? image.url} alt={alt ?? image.alt} width={image.width} height={image.height} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding={priority ? "sync" : "async"} className={className} style={style} />
    </picture>
  );
}
/** 5:4 frame. Artwork is contained, never cropped, unless the owner chose "cover" for this product. */
export function ProductThumb({ images, fit, focus, background, name, sizes, priority, hover = true, ratio = "5 / 4" }: { images: ImageDTO[]; fit: string; focus: string; background: string | null; name: string; sizes: string; priority?: boolean; hover?: boolean; ratio?: string }) {
  const [a, b] = images;
  const style = (im: ImageDTO) => ({ objectFit: (im.fit ?? fit) as "contain", objectPosition: im.focus ?? focus });
  return (
    <span className="relative block overflow-hidden rounded-xl" style={{ aspectRatio: ratio, backgroundColor: a?.background ?? background ?? "var(--color-peri)" }}>
      {a ? <Picture image={a} sizes={sizes} alt={a.alt || name} priority={priority} className="absolute inset-0 h-full w-full" style={style(a)} />
        : <span className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-muted">Picture coming soon</span>}
      {hover && b && (
        <span className={cx("absolute inset-0 hidden opacity-0 transition-opacity duration-200 [@media(hover:hover)]:block group-hover/card:opacity-100")} style={{ backgroundColor: b.background ?? background ?? "var(--color-peri)" }} aria-hidden="true">
          <Picture image={b} sizes={sizes} alt="" className="absolute inset-0 h-full w-full p-[4%]" style={{ objectFit: "contain" }} />
        </span>
      )}
    </span>
  );
}
