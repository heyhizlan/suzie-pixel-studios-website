"use client";
import { useRouter } from "next/navigation";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { orderImages, saveImage } from "@/app/admin-actions";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { uploadImage } from "@/lib/image-resize";
import { cx } from "@/lib/util";
import { ActionForm, Check, Op } from "./form";
export interface AdminImage { id: string; url: string; alt: string; width: number; height: number; fit: string | null; focus: string | null; background: string | null; needs_replacement: boolean; thumb: string }
export function Pictures({ productId, images, fit, background }: { productId: string; images: AdminImage[]; fit: string; background: string | null }) {
  const router = useRouter(), input = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(""), [errors, setErrors] = useState<string[]>([]), [over, setOver] = useState(false), [drag, setDrag] = useState<number | null>(null), [edit, setEdit] = useState<string | null>(null);
  const [list, setList] = useOptimistic(images), cur = list.find((i) => i.id === edit);
  const order = (from: number, to: number) => { if (to < 0 || to >= list.length || from === to) return; const n = [...list]; n.splice(to, 0, ...n.splice(from, 1)); startTransition(async () => { setList(n); await orderImages(productId, n.map((x) => x.id)); }); };
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    const bad: string[] = []; let n = 0; const all = [...files].filter((f) => f.type.startsWith("image/") && f.type !== "image/svg+xml");
    for (const f of all) { setBusy(`Uploading ${++n} of ${all.length}`); try { await uploadImage(productId, f, { name: f.name }); } catch (e) { bad.push((e as Error).message); } }
    if (all.length < files.length) bad.push("Some files were not pictures and were skipped.");
    setBusy(""); setErrors(bad); if (input.current) input.current.value = ""; router.refresh();
  };
  return (
    <div>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {list.map((im, i) => (
          <li key={im.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => { if (drag !== null) e.preventDefault(); }} onDrop={(e) => { if (drag !== null) { e.preventDefault(); order(drag, i); setDrag(null); } }} onDragEnd={() => setDrag(null)} className={cx("cursor-grab", drag === i && "opacity-40")}>
            <div className="relative aspect-[5/4] overflow-hidden rounded-lg" style={{ background: im.background ?? background ?? "#e3e8ff" }}><img src={im.thumb} alt={im.alt} draggable={false} className="h-full w-full" style={{ objectFit: (im.fit ?? fit) as "contain", objectPosition: im.focus ?? "50% 50%" }} />{i === 0 && <span className="absolute left-2 top-2 rounded bg-ink px-2 py-0.5 text-xs font-bold text-white">Cover</span>}{im.needs_replacement && <span className="absolute inset-x-0 bottom-0 bg-brick px-2 py-1 text-xs font-semibold text-white">Check for a watermark</span>}</div>
            <div className="mt-1 flex justify-between"><span><button type="button" className="icon-btn h-9 w-9" aria-label={`Move picture ${i + 1} earlier`} onClick={() => order(i, i - 1)} disabled={i === 0}><Icon name="arrow" size={17} className={cx("rotate-180", i === 0 && "opacity-30")} /></button><button type="button" className="icon-btn h-9 w-9" aria-label={`Move picture ${i + 1} later`} onClick={() => order(i, i + 1)} disabled={i === list.length - 1}><Icon name="arrow" size={17} className={cx(i === list.length - 1 && "opacity-30")} /></button></span><button type="button" className="min-h-9 px-1 text-sm font-semibold text-cobalt hover:underline" onClick={() => setEdit(im.id)}>Edit</button></div>
          </li>
        ))}
        <li><label onDragOver={(e) => { if (drag === null) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (drag === null) void add(e.dataTransfer.files); }} className={cx("grid aspect-[5/4] cursor-pointer place-items-center rounded-lg border-2 border-dashed p-3 text-center text-[.9375rem] font-semibold has-focus-visible:outline-3 has-focus-visible:outline-cobalt", over ? "border-cobalt bg-peri text-cobalt" : "border-[#8b8fa3] text-ink hover:border-cobalt hover:text-cobalt")}><input ref={input} type="file" aria-label="Choose pictures" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" multiple className="sr-only" disabled={!!busy} onChange={(e) => add(e.target.files)} /><span role="status">{busy || <>Drop pictures here<span className="block text-sm font-normal text-muted">or choose several at once</span></>}</span></label></li>
      </ul>
      {errors.length > 0 && <ul role="alert" className="mt-3 text-[.9375rem] font-semibold text-brick">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <Dialog open={!!cur} onClose={() => setEdit(null)} kind="drawer" className="sm:max-w-lg" label="Edit picture">{cur && <ImageEditor key={cur.id} im={cur} fit={fit} background={background} close={() => setEdit(null)} />}</Dialog>
    </div>
  );
}
function ImageEditor({ im, fit, background, close }: { im: AdminImage; fit: string; background: string | null; close: () => void }) {
  const [fx0, fy0] = (im.focus ?? "50% 50%").split(" ").map((x) => parseInt(x)), [v, setV] = useState({ fit: im.fit ?? fit, fx: fx0, fy: fy0, bg: im.background ?? background ?? "#E3E8FF" }), own = im.background !== null, [custom, setCustom] = useState(own);
  const frame = (ratio: string, label: string, w: string) => <figure className={w}><div className="overflow-hidden rounded-lg" style={{ aspectRatio: ratio, background: v.bg }}><img src={im.thumb} alt="" className="h-full w-full" style={{ objectFit: v.fit as "contain", objectPosition: `${v.fx}% ${v.fy}%` }} /></div><figcaption className="mt-1 text-sm text-muted">{label}</figcaption></figure>;
  return (
    <div className="flex h-full flex-col overflow-y-auto p-5"><div className="mb-4 flex items-center justify-between"><h2 className="a-h2">Edit picture</h2><button type="button" className="icon-btn" aria-label="Close" onClick={close}><Icon name="close" /></button></div>
      <p className="mb-2 text-sm font-semibold text-ink">How it looks in the shop</p><div className="flex items-end gap-4">{frame("5 / 4", "Product card", "w-1/2")}{frame("5 / 4", "Phone", "w-1/4")}{frame("1 / 1", "Bag", "w-1/6")}</div>
      <ActionForm action={saveImage} className="mt-6 grid gap-4" extra={<Op action={saveImage} fields={{ id: im.id, op: "delete" }} confirm="Remove this picture from the product?" className="btn btn-danger btn-sm">Remove</Op>}>
        <input type="hidden" name="id" value={im.id} /><div><label className="label" htmlFor="im-alt">Description for people who cannot see it</label><input id="im-alt" name="alt" className="field" defaultValue={im.alt} maxLength={300} /></div>
        <fieldset><legend className="label">Fit</legend><label className="mr-5 inline-flex min-h-9 items-center gap-2"><input type="radio" name="fit" value="contain" className="check" checked={v.fit === "contain"} onChange={() => setV({ ...v, fit: "contain" })} />Show all of it</label><label className="inline-flex min-h-9 items-center gap-2"><input type="radio" name="fit" value="cover" className="check" checked={v.fit === "cover"} onChange={() => setV({ ...v, fit: "cover" })} />Fill the frame (crops the edges)</label></fieldset>
        {v.fit === "cover" && <div className="grid grid-cols-2 gap-4">{(["fx", "fy"] as const).map((k) => <label key={k} className="text-sm font-semibold text-ink">{k === "fx" ? "Left to right" : "Top to bottom"}<input type="range" min={0} max={100} value={v[k]} onChange={(e) => setV({ ...v, [k]: +e.target.value })} className="mt-2 block w-full accent-cobalt" /></label>)}</div>}<input type="hidden" name="fx" value={v.fx} /><input type="hidden" name="fy" value={v.fy} />
        <div className="flex items-center gap-4"><label className="flex items-center gap-2"><input type="checkbox" className="check" checked={custom} onChange={(e) => setCustom(e.target.checked)} />Own background color</label>{custom && <input type="color" name="background" aria-label="Background color" value={v.bg} onChange={(e) => setV({ ...v, bg: e.target.value })} className="h-10 w-14 cursor-pointer" />}</div>
        <Check name="needsReplacement" label="Needs replacing" hint="Tick when the picture still has an Etsy watermark or shop link on it. Artwork is never changed automatically." defaultChecked={im.needs_replacement} />
      </ActionForm><p className="mt-6 text-sm text-muted">Original: {im.width} × {im.height}. <a className="link" href={im.url} target="_blank" rel="noopener">Open it</a></p></div>
  );
}
