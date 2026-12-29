import { Injectable } from "@nestjs/common";
import { ThrottlerStorage } from "@nestjs/throttler";
import { KvService } from "./kv.js";

/** Request limits per client address, kept in Redis when available (shared by all app processes). */
@Injectable()
export class KvThrottlerStorage implements ThrottlerStorage {
  constructor(private kvs: KvService) {}
  async increment(key: string, ttl: number, limit: number, _block: number, name: string) {
    const sec = Math.max(1, Math.ceil(ttl / 1000));
    const { count, ttl: left } = await this.kvs.kv.incr("th:" + name + ":" + key, sec);
    const blocked = count > limit;
    return { totalHits: count, timeToExpire: left, isBlocked: blocked, timeToBlockExpire: blocked ? left : 0 };
  }
}
