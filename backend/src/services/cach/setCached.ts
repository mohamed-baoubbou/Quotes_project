const _cache = new Map<string, { value: any; expiresAt: number }>();

function setCached(key: string, value: any, ttlMs: number = 5 * 60 * 1000): void { // default 5 min
  _cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}
export default setCached