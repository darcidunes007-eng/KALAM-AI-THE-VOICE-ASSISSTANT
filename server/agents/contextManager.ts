import crypto from 'node:crypto';
import type { GroundingSourceItem } from '../geminiClient';

export interface CachedResearchEntry {
  text: string;
  sources: GroundingSourceItem[];
  searchUsed: boolean;
  cachedAt: number;
}

export class SharedContextCache {
  private readonly cache = new Map<string, CachedResearchEntry>();
  private readonly inFlight = new Map<string, Promise<CachedResearchEntry>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs = 5 * 60_000, maxEntries = 100) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  buildKey(params: { message: string; language: string; enableSearch: boolean; domain: string }): string {
    const normalized = `${params.language}|${params.enableSearch}|${params.domain}|${params.message.trim().toLowerCase()}`;
    return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 24);
  }

  get(key: string, now = Date.now()): CachedResearchEntry | null {
    const hit = this.cache.get(key);
    if (!hit) return null;
    if (now - hit.cachedAt > this.ttlMs) {
      this.cache.delete(key);
      return null;
    }
    return hit;
  }

  set(key: string, value: Omit<CachedResearchEntry, 'cachedAt'>, now = Date.now()): void {
    if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(key, { ...value, cachedAt: now });
  }

  /**
   * Deduplicates identical concurrent requests so parallel clicks or retries share one upstream call.
   */
  async dedupeRun(
    key: string,
    executor: () => Promise<Omit<CachedResearchEntry, 'cachedAt'>>,
  ): Promise<{ entry: CachedResearchEntry; fromCache: boolean }> {
    const existing = this.get(key);
    if (existing) {
      return { entry: existing, fromCache: true };
    }

    const pending = this.inFlight.get(key);
    if (pending) {
      const entry = await pending;
      return { entry, fromCache: true };
    }

    const promise = executor()
      .then((res) => {
        const entry: CachedResearchEntry = { ...res, cachedAt: Date.now() };
        this.set(key, res);
        return entry;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    const entry = await promise;
    return { entry, fromCache: false };
  }
}

export function compressConversationHistory(
  history: Array<{ role: 'user' | 'assistant'; text: string }>,
  maxTurns = 8,
): Array<{ role: 'user' | 'assistant'; text: string }> {
  if (!Array.isArray(history) || history.length === 0) return [];
  return history.slice(-maxTurns).map((turn) => ({
    role: turn.role,
    text: turn.text.length > 900 ? `${turn.text.slice(0, 900)}...` : turn.text,
  }));
}
