const _cache = new Map<string, { value: any; expiresAt: number }>();
function getCached(key: string): any {
  const entry = _cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { _cache.delete(key); return null; }
  return entry.value;
}
function setCached(key: string, value: any, ttlMs: number = 5 * 60 * 1000): void { // default 5 min
  _cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}
function clearCachePattern(pattern: string): void {
  for (const key of Array.from(_cache.keys())) {
    if (key.includes(pattern)) {
      _cache.delete(key);
    }
  }
}


function clearCachesForQuote(quote: any): void {
  if (quote?.actor) clearCachePattern(`quotes:author:${quote.actor}`);
  clearCachePattern("quotes:best");
  clearCachePattern("quotes:random");
  clearCachePattern("quotes:topic:");
}

export default clearCachesForQuote