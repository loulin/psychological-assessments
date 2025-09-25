export type SessionAuditEventType =
  | 'token.generated'
  | 'token.consumed'
  | 'token.expired'
  | 'cache.hit'
  | 'cache.miss'
  | 'cache.revoked'
  | 'session.locked'
  | 'session.error';

export type AuditSeverity = 'info' | 'warn' | 'error';

export interface SessionAuditEvent {
  eventType: SessionAuditEventType;
  openid?: string;
  severity?: AuditSeverity;
  metadata?: Record<string, unknown>;
}

export interface SanitizedSessionAuditEvent {
  eventType: SessionAuditEventType;
  severity: AuditSeverity;
  openidHash?: string;
  metadata?: Record<string, unknown>;
}

export type OpenIdHashFn = (openid: string) => string;

const METADATA_WHITELIST = new Set([
  'channel',
  'redirectPath',
  'tokenId',
  'retryInMinutes',
  'ttlSeconds',
  'errorCode',
  'reason',
  'cacheState',
  'count',
]);

function filterMetadata(metadata: Record<string, unknown> | undefined) {
  if (!metadata) {
    return undefined;
  }

  const filtered = Object.entries(metadata).filter(
    ([key, value]) => METADATA_WHITELIST.has(key) && value !== undefined && value !== null
  );

  if (filtered.length === 0) {
    return undefined;
  }

  return Object.fromEntries(filtered);
}

export class SessionPrivacyPolicy {
  constructor(private readonly hashOpenId: OpenIdHashFn | null = null) {}

  sanitize(event: SessionAuditEvent): SanitizedSessionAuditEvent {
    const sanitized: SanitizedSessionAuditEvent = {
      eventType: event.eventType,
      severity: event.severity ?? 'info',
    };

    if (event.openid && this.hashOpenId) {
      try {
        sanitized.openidHash = this.hashOpenId(event.openid);
      } catch {
        // Ignore hashing failures and fall back to redacted output.
      }
    }

    sanitized.metadata = filterMetadata(event.metadata);

    return sanitized;
  }

  buildFallbackLog(event: SessionAuditEvent): string {
    const scopes: string[] = [event.eventType, `[${event.severity ?? 'info'}]`];
    const summary = event.metadata?.reason ?? event.metadata?.errorCode;
    if (summary) {
      scopes.push(String(summary));
    }
    return scopes.join(' ');
  }
}

export const SESSION_AUDIT_METADATA_WHITELIST = METADATA_WHITELIST;
