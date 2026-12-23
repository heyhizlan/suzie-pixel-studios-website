import "server-only";
import { googleDrive } from "./google-drive";
import { r2Private } from "./r2";
import { demoStorage } from "./demo";
import { StorageError, type StorageProvider } from "./types";
export { StorageError } from "./types";

const PROVIDERS: Record<string, StorageProvider> = { google_drive: googleDrive, r2: r2Private, demo: demoStorage };
export function storage(name: string): StorageProvider {
  const p = PROVIDERS[name];
  if (!p) throw new StorageError(`Unknown storage "${name}".`, "missing");
  return p;
}
