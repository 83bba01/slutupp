export async function verifyRecaptcha(token: string, action: string) {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!process.env.RECAPTCHA_SITE_KEY || !secret || !token || token.length > 4096) return false;
  try {
    const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!response.ok) return false;
    const verified = await response.json();
    const hostname = new URL(process.env.APP_URL ?? 'https://tstv2.slutupp.se').hostname;
    return verified.success === true && verified.action === action &&
      verified.hostname === hostname && typeof verified.score === 'number' && verified.score >= 0.5;
  } catch {
    return false;
  }
}
