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

  return NextResponse.redirect(new URL(redirectTo, request.url));
}
