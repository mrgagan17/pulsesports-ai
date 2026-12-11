import { Prisma } from "@prisma/client";
import { prisma, isDatabaseAvailable } from "@/lib/prisma";

interface MemoryEntry<T> {
  value: T;
  expiresAt: number;
  fetchedAt: number;
}

const globalCache = globalThis as unknown as {
  __sportsMemoryCache?: Map<string, MemoryEntry<unknown>>;
  __sportsInFlight?: Map<string, Promise<unknown>>;
  __sportsCacheStats?: { hits: number; misses: number; coalesced: number };
};

const memoryCache =
  globalCache.__sportsMemoryCache ?? new Map<string, MemoryEntry<unknown>>();
const inFlight =
  globalCache.__sportsInFlight ?? new Map<string, Promise<unknown>>();
const stats = globalCache.__sportsCacheStats ?? {
  hits: 0,
  misses: 0,
  coalesced: 0
};

globalCache.__sportsMemoryCache = memoryCache;
globalCache.__sportsInFlight = inFlight;
globalCache.__sportsCacheStats = stats;

export interface CacheMeta {
  kind: "scoreboard" | "match" | "standings" | "players";
  sport: string;
  league: string;
  matchId?: string;
  status?: string;
  provider: string;
  ttlSeconds: number;
  bypassMemory?: boolean;
}

export interface CacheResult<T> {
  data: T;
  cacheStatus: "L1_HIT" | "L2_PG_HIT" | "MISS";
}

export function getCacheStats() {
  return { ...stats, memoryEntries: memoryCache.size };
}

export function invalidateCachePrefix(prefix: string) {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

/**
 * Two-tier smart TTL cache with in-flight promise coalescing:
 * 1. L1 In-Memory TTL cache
 * 2. L2 PostgreSQL CachedFixture table (shared across instances/users)
 * 3. Upstream fetcher (deduplicated so concurrent viewers trigger 1 call)
 */
export async function withSmartCache<T>(
  cacheKey: string,
  meta: CacheMeta,
  fetcher: () => Promise<T>
): Promise<CacheResult<T>> {
  const now = Date.now();

  // L1 Memory lookup
  if (!meta.bypassMemory) {
    const mem = memoryCache.get(cacheKey);
    if (mem && now < mem.expiresAt) {
      stats.hits += 1;
      return { data: mem.value as T, cacheStatus: "L1_HIT" };
    }
  }

  // Coalesce concurrent upstream fetches for the exact same key
  const existingFlight = inFlight.get(cacheKey);
  if (existingFlight) {
    stats.coalesced += 1;
    const data = (await existingFlight) as T;
    return { data, cacheStatus: "L1_HIT" };
  }

  const work = (async (): Promise<CacheResult<T>> => {
    const dbUp = await isDatabaseAvailable();

    // L2 PostgreSQL lookup
    if (dbUp && !meta.bypassMemory) {
      try {
        const cached = await prisma.cachedFixture.findUnique({
          where: { cacheKey }
        });
        if (cached && cached.expiresAt.getTime() > Date.now()) {
          stats.hits += 1;
          const payload = cached.payload as unknown as T;
          memoryCache.set(cacheKey, {
            value: payload,
            fetchedAt: cached.fetchedAt.getTime(),
            expiresAt: cached.expiresAt.getTime()
          });
          await prisma.cachedFixture
            .update({
              where: { cacheKey },
              data: { hitCount: { increment: 1 } }
            })
            .catch(() => {});
          return { data: payload, cacheStatus: "L2_PG_HIT" };
        }
      } catch {
        // Fall through to upstream fetch
      }
    }

    // Upstream fetch
    stats.misses += 1;
    const fresh = await fetcher();
    const expiresAtMs = Date.now() + meta.ttlSeconds * 1000;

    memoryCache.set(cacheKey, {
      value: fresh,
      fetchedAt: Date.now(),
      expiresAt: expiresAtMs
    });

    if (dbUp) {
      const jsonPayload = fresh as unknown as Prisma.InputJsonValue;
      await prisma.cachedFixture
        .upsert({
          where: { cacheKey },
          create: {
            cacheKey,
            kind: meta.kind,
            sport: meta.sport,
            league: meta.league,
            matchId: meta.matchId ?? null,
            status: meta.status ?? null,
            provider: meta.provider,
            payload: jsonPayload,
            expiresAt: new Date(expiresAtMs),
            hitCount: 0
          },
          update: {
            payload: jsonPayload,
            provider: meta.provider,
            status: meta.status ?? null,
            fetchedAt: new Date(),
            expiresAt: new Date(expiresAtMs)
          }
        })
        .catch(() => {});
    }

    return { data: fresh, cacheStatus: "MISS" };
  })();

  inFlight.set(
    cacheKey,
    work.then((r) => r.data)
  );

  try {
    return await work;
  } finally {
    inFlight.delete(cacheKey);
  }
}
