import { bench, describe } from 'vitest';
import { Buffer } from 'node:buffer';
import { VerificationLinkService } from '../../apps/api/src/modules/wechat-session/services/verification-link.service';
import { SessionConsumeService } from '../../apps/api/src/modules/wechat-session/services/session-consume.service';
import { SessionStatusService } from '../../apps/api/src/modules/wechat-session/services/session-status.service';

class InMemoryTokenRepository {
  private readonly store = new Map<string, any>();

  async create(input: any) {
    this.store.set(input.tokenId, { ...input });
    return input;
  }

  async findActiveByTokenHash(tokenHash: string, reference: Date) {
    const match = Array.from(this.store.values()).find(
      (item) => item.tokenHash === tokenHash && item.expiresAt > reference && !item.consumedAt
    );
    return match ? { ...match } : null;
  }

  async findLatestByTokenHash(tokenHash: string) {
    const match = Array.from(this.store.values()).find((item) => item.tokenHash === tokenHash);
    return match ? { ...match } : null;
  }

  async findActiveByOpenIdHash(openidHash: string, reference: Date) {
    const match = Array.from(this.store.values()).find(
      (item) => item.openidHash === openidHash && item.expiresAt > reference && !item.consumedAt
    );
    return match ? { ...match } : null;
  }

  async consumeToken(tokenHash: string, reference: Date) {
    const match = Array.from(this.store.values()).find((item) => item.tokenHash === tokenHash);
    if (!match || match.consumedAt) {
      return null;
    }
    match.consumedAt = reference;
    return { ...match };
  }

  reset() {
    this.store.clear();
  }
}

class InMemoryCacheRepository {
  private readonly store = new Map<string, any>();

  async findByOpenIdHash(openidHash: string) {
    const entry = this.store.get(openidHash);
    return entry ? { ...entry } : null;
  }

  async upsert(input: any) {
    this.store.set(input.openidHash, { ...input });
    return { ...input };
  }

  async touch(openidHash: string, accessedAt: Date) {
    const entry = this.store.get(openidHash);
    if (entry) {
      entry.lastAccessedAt = accessedAt;
      entry.updatedAt = accessedAt;
    }
  }

  async revoke(openidHash: string, reason: string, reference: Date) {
    const entry = this.store.get(openidHash);
    if (entry) {
      entry.revocationReason = reason;
      entry.updatedAt = reference;
    }
  }

  reset() {
    this.store.clear();
  }
}

class NoopAuditRepository {
  async record(): Promise<void> {}
}

class NoopLogger {
  logWeChatSession(): void {}
  logRetention(): void {}
  logConsent(): void {}
  logScore(): void {}
}

describe('WeChat session performance', () => {
  const tokensRepo = new InMemoryTokenRepository();
  const cacheRepo = new InMemoryCacheRepository();
  const audits = new NoopAuditRepository();
  const logger = new NoopLogger();
  const hashOpenId = (openid: string) => `hash:${openid}`;
  const config = { sessionRedirectBase: 'https://example.com/wechat/session' };

  const verificationLinkService = new VerificationLinkService(
    tokensRepo as never,
    audits as never,
    logger as never,
    hashOpenId,
    config
  );

  const consumeService = new SessionConsumeService(
    tokensRepo as never,
    cacheRepo as never,
    audits as never,
    logger as never
  );

  const statusService = new SessionStatusService(
    tokensRepo as never,
    cacheRepo as never,
    audits as never,
    logger as never
  );

  bench('generate 500 verification links', async () => {
    tokensRepo.reset();
    cacheRepo.reset();

    for (let i = 0; i < 500; i += 1) {
      await verificationLinkService.generateLink({
        openid: `openid-${i}`,
        channel: 'keyword',
      });
    }
  });

  bench('consume 500 verification links', async () => {
    tokensRepo.reset();
    cacheRepo.reset();

    const records: Array<{ token: string; openid: string }> = [];
    for (let i = 0; i < 500; i += 1) {
      const link = await verificationLinkService.generateLink({
        openid: `openid-${i}`,
        channel: 'keyword',
      });
      records.push({ token: link.token, openid: `openid-${i}` });
    }

    for (const record of records) {
      await consumeService.consume({ token: record.token });
      await statusService.query(record.token);
    }
  });
});
