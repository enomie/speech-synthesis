// Render once, replay: keeps the most recently used renders.
const MAX_ENTRIES = 200;

export function createRenderCache(limit = MAX_ENTRIES) {
  const entries = new Map(); // insertion order = age
  return {
    get size() { return entries.size; },
    get(key, create) {
      const hit = entries.has(key), value = hit ? entries.get(key) : create();
      entries.delete(key);
      entries.set(key, value);
      if (entries.size > limit) entries.delete(entries.keys().next().value);
      return value;
    },
  };
}
