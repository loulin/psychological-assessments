import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

const WX_COOKIE_NAME = 'wx_openid_token';
const SEVEN_DAYS = 7 * 24 * 60 * 60;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const authCode = url.searchParams.get('code');
  const redirectTo = url.searchParams.get('redirect') || '/';

  if (!authCode) {
    const failure = new URL('/', request.url);
    failure.searchParams.set('auth', 'failed');
    return NextResponse.redirect(failure);
  }

  const token = Buffer.concat([randomBytes(8), Buffer.from(authCode)]).toString('hex');

  cookies().set(WX_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SEVEN_DAYS,
  });

  const host =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? 'localhost:3000';
  const protocol =
    request.headers.get('x-forwarded-proto') ?? (host.includes('localhost') ? 'http' : 'https');
  const target = redirectTo.startsWith('http')
    ? redirectTo
    : `${protocol}://${host}${redirectTo.startsWith('/') ? redirectTo : `/${redirectTo}`}`;

  return NextResponse.redirect(target);
}
