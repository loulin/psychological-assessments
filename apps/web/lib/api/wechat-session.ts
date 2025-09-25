const DEFAULT_API_BASE = 'http://localhost:4000/api/v1';

const normalizeBase = (base: string) => (base.endsWith('/') ? base.slice(0, -1) : base);

const API_BASE = normalizeBase(
  process.env.NEXT_PUBLIC_API_BASE_URL ?? process.env.INTERNAL_API_BASE_URL ?? DEFAULT_API_BASE
);

export interface SessionConsumeResponse {
  sessionExpiresAt: string;
  redirectPath: string;
  consentRequired: boolean;
}

export interface SessionStatusResponse {
  cacheValid: boolean;
  needsReverify: boolean;
  redirectPath: string;
  sessionExpiresAt?: string | null;
  message?: string;
}

export class WechatSessionError extends Error {
  constructor(
    public readonly operation: 'status' | 'consume',
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'WechatSessionError';
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { message?: string };
    return data?.message ?? response.statusText;
  } catch {
    return response.statusText;
  }
}

export async function fetchSessionStatus(token: string): Promise<SessionStatusResponse> {
  const url = `${API_BASE}/wechat/session/status?token=${encodeURIComponent(token)}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
  });

  if (response.ok) {
    return (await response.json()) as SessionStatusResponse;
  }

  const message = await parseErrorMessage(response);
  console.warn('[wechat-session] status failed', {
    status: response.status,
    message,
  });
  throw new WechatSessionError('status', response.status, message);
}

export async function consumeSessionToken(
  token: string,
  deviceFingerprint?: string | null
): Promise<SessionConsumeResponse> {
  const url = `${API_BASE}/wechat/session/consume`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({ token, deviceFingerprint: deviceFingerprint ?? undefined }),
  });

  if (response.ok) {
    return (await response.json()) as SessionConsumeResponse;
  }

  const message = await parseErrorMessage(response);
  console.warn('[wechat-session] consume failed', {
    status: response.status,
    message,
  });
  throw new WechatSessionError('consume', response.status, message);
}
