import { createHmac, timingSafeEqual } from 'node:crypto';

export function signValue(value: string, secret: string): string {
  const signature = createHmac('sha256', secret).update(value).digest('base64url');
  return `${value}.${signature}`;
}

export function verifySignedValue(
  signedValue: string | undefined,
  secret: string,
): string | undefined {
  if (!signedValue) {
    return undefined;
  }

  const separator = signedValue.lastIndexOf('.');

  if (separator <= 0) {
    return undefined;
  }

  const value = signedValue.slice(0, separator);
  const signature = signedValue.slice(separator + 1);
  const expectedSignature = createHmac('sha256', secret).update(value).digest('base64url');

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (signatureBuffer.length !== expectedBuffer.length) {
    return undefined;
  }

  return timingSafeEqual(signatureBuffer, expectedBuffer) ? value : undefined;
}
