import { rateLimit } from './redis.js';

export function clientIp(event) {
  const trustProxy = process.env.TRUST_PROXY === 'true';
  return (
    (trustProxy ? getRequestIP(event, { xForwardedFor: true }) : null) ??
    event.node.req.socket?.remoteAddress ??
    'unknown'
  );
}

/**
 * Identifies the caller: the authenticated user ID when available, otherwise
 * the client IP. Never trusts raw unverified cookie strings.
 */
export function clientKey(event, user = null) {
  if (user?.id) return `u:${user.id}`;
  return `ip:${clientIp(event)}`;
}

/**
 * Fixed-window throttle for expensive endpoints. Redis being unavailable means
 * the request is allowed through, exactly like the login limiter.
 */
export async function enforceRateLimit(
  event,
  name,
  limit,
  windowSeconds,
  key = clientKey(event)
) {
  const result = await rateLimit(`rl:${name}:${key}`, limit, windowSeconds);
  if (!result.allowed) {
    const minutes = Math.max(1, Math.round(windowSeconds / 60));
    const message = `Too many requests. Try again in about ${minutes} minute${
      minutes === 1 ? '' : 's'
    }.`;
    throw createError({
      statusCode: 429,
      statusMessage: message,
      data: { error: message },
    });
  }
  return result;
}
