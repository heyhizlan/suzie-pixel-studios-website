import { vi } from "vitest";
/** The monthly draw is random, so elsewhere it would sometimes make a printable under test free. tests/freebies.test.ts turns it back on. */
vi.mock("@/server/freebies", async (original) => ({ ...(await original<typeof import("@/server/freebies")>()), monthlyFreeIds: async () => [] }));
