// Deterministic RNG (Mulberry32) and state hashing utilities.
// Host must produce rng outputs and include them in commits per PRD.

export function mulberry32(seed: number) {
  let t = seed >>> 0;
  return function rnd() {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromString(s: string): number {
  // xmur3-like
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

// Lightweight stable JSON stringify (order keys)
export function stableStringify(obj: unknown): string {
  const seen = new WeakSet();
  const order = (value: any): any => {
    if (value && typeof value === 'object') {
      if (seen.has(value)) return '[Circular]';
      seen.add(value);
      if (Array.isArray(value)) return value.map(order);
      return Object.keys(value)
        .sort()
        .reduce((acc: any, k) => {
          acc[k] = order((value as any)[k]);
          return acc;
        }, {} as Record<string, any>);
    }
    if (typeof value === 'function') return undefined;
    return value;
  };
  return JSON.stringify(order(obj));
}

// Simple non-crypto hash for parity (FNV-1a 32-bit)
export function hash32(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // return as hex
  return ('0000000' + (h >>> 0).toString(16)).slice(-8);
}

export function computeStateHash(state: unknown): string {
  return hash32(stableStringify(state));
}
