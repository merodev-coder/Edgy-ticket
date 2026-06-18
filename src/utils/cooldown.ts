import { Limits } from './constants';

/**
 * In-memory cooldown tracker using a Map<compositeKey, expiryTimestamp>.
 *
 * Structured as a standalone class so swapping to Redis later is a
 * single-file change: implement the same interface backed by Redis SETEX
 * instead of a Map. The call sites stay identical.
 *
 * FIXME: This is per-process. If you scale horizontally (multiple shards
 * on different machines), users can bypass cooldowns by hitting a different
 * shard. Swap to Redis when that becomes a real problem.
 */
export class CooldownManager {
  private readonly cooldowns = new Map<string, number>();
  private readonly durationMs: number;

  constructor(durationMs: number = Limits.TICKET_COOLDOWN_MS) {
    this.durationMs = durationMs;
  }

  /**
   * Composite key so we can scope cooldowns per-guild.
   * A user spamming in Guild A shouldn't be blocked in Guild B.
   */
  private key(userId: string, guildId: string): string {
    return `${guildId}:${userId}`;
  }

  /**
   * Returns the remaining cooldown in ms, or 0 if the user is clear.
   * We return the remaining time so the caller can show "try again in X seconds".
   */
  remaining(userId: string, guildId: string): number {
    const expiry = this.cooldowns.get(this.key(userId, guildId));
    if (!expiry) return 0;

    const now = Date.now();
    if (now >= expiry) {
      // Expired — clean it up eagerly to prevent Map bloat
      this.cooldowns.delete(this.key(userId, guildId));
      return 0;
    }

    return expiry - now;
  }

  /** Returns true if the user is currently on cooldown */
  isOnCooldown(userId: string, guildId: string): boolean {
    return this.remaining(userId, guildId) > 0;
  }

  /** Sets a cooldown for the user starting now */
  set(userId: string, guildId: string): void {
    this.cooldowns.set(this.key(userId, guildId), Date.now() + this.durationMs);
  }

  /**
   * Periodic sweep to prevent unbounded memory growth.
   * Call this on an interval (e.g., every 5 minutes).
   * Not strictly necessary for small bots, but good hygiene.
   */
  sweep(): number {
    const now = Date.now();
    let swept = 0;
    for (const [key, expiry] of this.cooldowns) {
      if (now >= expiry) {
        this.cooldowns.delete(key);
        swept++;
      }
    }
    return swept;
  }
}

// Singleton instance — import this everywhere
export const ticketCooldown = new CooldownManager();
