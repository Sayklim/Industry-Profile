// Small key-value store for sessions and rate limits: Redis when REDIS_URL is set, otherwise this process's memory.
import { Injectable, Logger, OnModuleDestroy } from "@nestjs/common";
import { Redis } from "ioredis";
import { PrismaService } from "./prisma.service.js";
import { config } from "../config.js";

export interface Kv {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSec: number): Promise<void>;
  del(key: string): Promise<void>;
  /** Adds 1 and returns the new count; the key expires ttlSec after it was first created. */
  incr(key: string, ttlSec: number): Promise<{ count: number; ttl: number }>;
  ping(): Promise<boolean>;
  kind: "redis" | "memory" | "database";
}

class MemoryKv implements Kv {
  kind = "memory" as const;
  private m = new Map<string, { v: string; exp: number }>();
  private sweep = setInterval(() => { const n = Date.now(); for (const [k, x] of this.m) if (x.exp <= n) this.m.delete(k); }, 60_000).unref();
  private live(key: string) { const x = this.m.get(key); if (!x) return null; if (x.exp <= Date.now()) { this.m.delete(key); return null; } return x; }
  async get(key: string) { return this.live(key)?.v ?? null; }
  async set(key: string, v: string, ttl: number) { this.m.set(key, { v, exp: Date.now() + ttl * 1000 }); }
  async del(key: string) { this.m.delete(key); }
  async incr(key: string, ttl: number) {
    const x = this.live(key);
    if (!x) { this.m.set(key, { v: "1", exp: Date.now() + ttl * 1000 }); return { count: 1, ttl }; }
    x.v = String(+x.v + 1); return { count: +x.v, ttl: Math.ceil((x.exp - Date.now()) / 1000) };
  }
  async ping() { return true; }
  close() { clearInterval(this.sweep); }
}

class RedisKv implements Kv {
  kind = "redis" as const;
  constructor(public r: Redis, private p: string) {}
  async get(k: string) { return this.r.get(this.p + k); }
  async set(k: string, v: string, ttl: number) { await this.r.set(this.p + k, v, "EX", ttl); }
  async del(k: string) { await this.r.del(this.p + k); }
  async incr(k: string, ttl: number) {
    const key = this.p + k;
    const res = await this.r.multi().incr(key).expire(key, ttl, "NX").ttl(key).exec();
    const count = Number(res?.[0]?.[1] ?? 1), left = Number(res?.[2]?.[1] ?? ttl);
    return { count, ttl: left > 0 ? left : ttl };
  }
  async ping() { try { return (await this.r.ping()) === "PONG"; } catch { return false; } }
}

/** Database store: used when there is no Redis, and works with several app processes (Plesk/Passenger can start more than one). */
class DbKv implements Kv {
  kind = "database" as const;
  private sweep: NodeJS.Timeout;
  // exp is stored in UTC (the driver converts JS dates), so SQL comparisons must use UTC_TIMESTAMP, not the server's local NOW().
  constructor(private db: PrismaService) { this.sweep = setInterval(() => { this.db.$executeRaw`DELETE FROM kv_store WHERE exp < UTC_TIMESTAMP(3)`.catch(() => {}); }, 5 * 60_000).unref(); }
  private exp(ttl: number) { return new Date(Date.now() + ttl * 1000); }
  async get(k: string) { const r = await this.db.kvEntry.findUnique({ where: { k } }); return r && r.exp.getTime() > Date.now() ? r.v : null; }
  async set(k: string, v: string, ttl: number) { await this.db.kvEntry.upsert({ where: { k }, create: { k, v, exp: this.exp(ttl) }, update: { v, exp: this.exp(ttl) } }); }
  async del(k: string) { await this.db.kvEntry.deleteMany({ where: { k } }); }
  async incr(k: string, ttl: number) {
    const e = this.exp(ttl);
    await this.db.$executeRaw`INSERT INTO kv_store (k, v, exp) VALUES (${k}, '1', ${e})
      ON DUPLICATE KEY UPDATE v = IF(exp < UTC_TIMESTAMP(3), '1', CAST(CAST(v AS UNSIGNED) + 1 AS CHAR)), exp = IF(exp < UTC_TIMESTAMP(3), VALUES(exp), exp)`;
    const r = await this.db.kvEntry.findUnique({ where: { k } });
    return { count: Number(r?.v || 1), ttl: r ? Math.max(1, Math.ceil((r.exp.getTime() - Date.now()) / 1000)) : ttl };
  }
  async ping() { try { await this.db.$queryRaw`SELECT 1`; return true; } catch { return false; } }
  close() { clearInterval(this.sweep); }
}

@Injectable()
export class KvService implements OnModuleDestroy {
  private log = new Logger("Kv");
  readonly kv: Kv;
  constructor(db: PrismaService) {
    if (config.redisUrl) {
      const r = new Redis(config.redisUrl, { maxRetriesPerRequest: 2, enableOfflineQueue: true, lazyConnect: false });
      r.on("error", e => this.log.warn("Redis: " + e.message));
      this.kv = new RedisKv(r, config.redisPrefix);
      this.log.log("Sessions and rate limits use Redis");
    } else if (config.kvStore == "memory") {
      this.kv = new MemoryKv();
      this.log.warn("KV_STORE=memory: sessions and rate limits are kept in this process only (for testing; sign-ins end when the app restarts)");
    } else {
      this.kv = new DbKv(db);
      this.log.warn("REDIS_URL is not set: sessions and rate limits are kept in the database (works, but Redis is faster)");
    }
  }
  async onModuleDestroy() { if (this.kv instanceof RedisKv) await this.kv.r.quit().catch(() => {}); if (this.kv instanceof MemoryKv || this.kv instanceof DbKv) this.kv.close(); }
}
