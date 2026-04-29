
const _cache = new Map<string, { value: any; expiresAt: number }>();

function getCached(key: string): any {
  const entry = _cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { _cache.delete(key); return null; }
  return entry.value;
}


export default getCached