import "server-only";

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
/** Little-endian fields: [value, bytes]. */
const fields = (...f: [number, 2 | 4][]) => { const b = new DataView(new ArrayBuffer(f.reduce((s, x) => s + x[1], 0))); let at = 0; for (const [v, n] of f) { if (n === 2) b.setUint16(at, v, true); else b.setUint32(at, v, true); at += n; } return new Uint8Array(b.buffer); };
const LIMIT = 0xffffffff;

/**
 * Streams a plain ZIP (stored, not compressed: PDFs and pictures barely shrink). Each file is opened only when its turn comes, so nothing is held in memory.
 * `entries` can therefore decide late what to add. Classic ZIP, so the whole thing must stay under 4 GB.
 */
export function zipStream(entries: AsyncIterable<{ name: string; body: AsyncIterable<Uint8Array> }>): ReadableStream<Uint8Array> {
  async function* bytes() {
    const index: Uint8Array[] = [];
    let at = 0;
    for await (const e of entries) {
      const name = new TextEncoder().encode(e.name), start = at, flags = 0x0808; // sizes follow the data, names are UTF-8
      const head = fields([0x04034b50, 4], [20, 2], [flags, 2], [0, 2], [0, 2], [0x21, 2], [0, 4], [0, 4], [0, 4], [name.length, 2], [0, 2]);
      yield head; yield name; at += head.length + name.length;
      let crc = LIMIT, size = 0;
      for await (const chunk of e.body) {
        for (let i = 0; i < chunk.length; i++) crc = TABLE[(crc ^ chunk[i]) & 255] ^ (crc >>> 8);
        size += chunk.length; at += chunk.length;
        if (at > LIMIT) throw new Error("This ZIP is over 4 GB.");
        yield chunk;
      }
      crc = (crc ^ LIMIT) >>> 0;
      const tail = fields([0x08074b50, 4], [crc, 4], [size, 4], [size, 4]);
      yield tail; at += tail.length;
      index.push(fields([0x02014b50, 4], [20, 2], [20, 2], [flags, 2], [0, 2], [0, 2], [0x21, 2], [crc, 4], [size, 4], [size, 4], [name.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [start, 4]), name);
    }
    const from = at;
    for (const b of index) { yield b; at += b.length; }
    yield fields([0x06054b50, 4], [0, 2], [0, 2], [index.length / 2, 2], [index.length / 2, 2], [at - from, 4], [from, 4], [0, 2]);
  }
  const it = bytes();
  return new ReadableStream<Uint8Array>({
    async pull(c) { try { const r = await it.next(); if (r.done) c.close(); else c.enqueue(r.value); } catch (e) { c.error(e); } },
    async cancel() { await it.return(undefined); },
  });
}
