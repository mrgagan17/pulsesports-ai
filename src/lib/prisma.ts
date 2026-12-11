import { PrismaClient } from "@prisma/client";
import net from "node:net";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  __dbAvailability?: { ok: boolean; checkedAt: number };
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error"] : ["error"]
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

function checkTcpPort(host: string, port: number, timeoutMs = 250): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, host);
  });
}

/**
 * Fast, memoized PostgreSQL reachability check so demo/offline fallback
 * never stalls requests waiting on connection retries.
 */
export async function isDatabaseAvailable(): Promise<boolean> {
  const urlStr = process.env.DATABASE_URL;
  if (!urlStr) return false;

  const cached = globalForPrisma.__dbAvailability;
  const ttlMs = cached?.ok ? 30_000 : 15_000;
  if (cached && Date.now() - cached.checkedAt < ttlMs) {
    return cached.ok;
  }

  try {
    const parsed = new URL(urlStr);
    const host = parsed.hostname || "localhost";
    const port = Number(parsed.port || "3306");
    const reachable = await checkTcpPort(host, port, 300);
    if (!reachable) {
      globalForPrisma.__dbAvailability = { ok: false, checkedAt: Date.now() };
      return false;
    }

    await prisma.$queryRaw`SELECT 1`;
    globalForPrisma.__dbAvailability = { ok: true, checkedAt: Date.now() };
    return true;
  } catch {
    globalForPrisma.__dbAvailability = { ok: false, checkedAt: Date.now() };
    return false;
  }
}
