export interface OpenFile { body: ReadableStream<Uint8Array>; size: number | null; mimeType: string | null }
export interface FileInfo { name: string; mimeType: string; size: number | null }
/** Swap Google Drive for R2, Supabase Storage or S3 by writing one more of these. */
export interface StorageProvider {
  open(ref: string): Promise<OpenFile>;
  stat(ref: string): Promise<FileInfo>;
}
export class StorageError extends Error {
  constructor(message: string, readonly kind: "missing" | "temporary") { super(message); }
}
