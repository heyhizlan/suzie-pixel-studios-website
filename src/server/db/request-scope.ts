/** An object that lives exactly as long as the current request, or null. Swapped for ./request-scope.worker on Cloudflare. */
export const requestScope = (): object | null => null;
