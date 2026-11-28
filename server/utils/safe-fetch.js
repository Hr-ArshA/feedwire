import { lookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';
import zlib from 'node:zlib';

const MAX_REDIRECTS = 5;

function blocked(message) {
  return createError({
    statusCode: 400,
    statusMessage: message,
    data: { error: message },
  });
}

function isPrivateIPv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true; // multicast + reserved
  return false;
}

function parseIPv6Groups(ip) {
  const clean = ip.toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  const halves = clean.split('::');
  if (halves.length > 2) return null;

  const parseSide = (part) => {
    if (!part) return [];
    const tokens = part.split(':');
    const out = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (token.includes('.')) {
        if (i !== tokens.length - 1) return null;
        const octets = token.split('.').map(Number);
        if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
          return null;
        }
        out.push((octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
        out.push(parseInt(token, 16));
      }
    }
    return out;
  };

  const left = parseSide(halves[0]);
  if (!left) return null;
  if (halves.length === 1) return left.length === 8 ? left : null;

  const right = parseSide(halves[1]);
  if (!right) return null;
  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;
  return [...left, ...Array(missing).fill(0), ...right];
}

function groupsToIPv4(hi, lo) {
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

export function isPrivateIp(ip) {
  const version = isIP(ip);
  if (version === 4) return isPrivateIPv4(ip);
  if (version !== 6) return true;

  const groups = parseIPv6Groups(ip);
  if (!groups) return true;

  const allZeroPrefix = groups.slice(0, 6).every((g) => g === 0);
  // :: (unspecified) and ::1 (loopback)
  if (allZeroPrefix && groups[6] === 0 && (groups[7] === 0 || groups[7] === 1)) {
    return true;
  }
  // IPv4-compatible ::/96 and IPv4-mapped ::ffff:0:0/96 (both dotted and hex)
  if (
    (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) ||
    allZeroPrefix
  ) {
    return isPrivateIPv4(groupsToIPv4(groups[6], groups[7]));
  }
  // NAT64 64:ff9b::/96 and 64:ff9b:1::/48
  if (groups[0] === 0x0064 && (groups[1] === 0xff9b || groups[1] === 0xff9b)) {
    return isPrivateIPv4(groupsToIPv4(groups[6], groups[7]));
  }
  // Discard-only 100::/64
  if (groups[0] === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) {
    return true;
  }
  // 2001:db8::/32 documentation, 2001:10::/28 ORCHID
  if (groups[0] === 0x2001 && (groups[1] === 0x0db8 || (groups[1] & 0xfff0) === 0x0010)) {
    return true;
  }
  // Unique local fc00::/7
  if ((groups[0] & 0xfe00) === 0xfc00) return true;
  // Link-local fe80::/10 and deprecated site-local fec0::/10
  if ((groups[0] & 0xffc0) === 0xfe80 || (groups[0] & 0xffc0) === 0xfec0) return true;
  // Multicast ff00::/8
  if ((groups[0] & 0xff00) === 0xff00) return true;
  return false;
}

/**
 * Rejects anything that could reach the host machine or the local network.
 * DNS is resolved here and every returned address is checked, returning both
 * the parsed URL and the validated IP records so the caller can pin the IP.
 */
async function resolvePublicTarget(raw) {
  let url;
  try {
    url = new URL(String(raw));
  } catch {
    throw blocked('Enter a valid http(s) URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw blocked('Only http and https URLs are supported');
  }

  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!host) throw blocked('URL has no host');

  const ipVersion = isIP(host);
  if (ipVersion) {
    if (isPrivateIp(host)) throw blocked('That address is not allowed');
    return { url, records: [{ address: host, family: ipVersion }] };
  }

  let records;
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw blocked(`Could not resolve ${host}`);
  }
  if (!records.length) throw blocked(`Could not resolve ${host}`);
  if (records.some((record) => isPrivateIp(record.address))) {
    throw blocked('That address is not allowed');
  }
  return { url, records };
}

export async function assertPublicUrl(raw) {
  const { url } = await resolvePublicTarget(raw);
  return url;
}

function pinnedLookup(records) {
  return (_hostname, opts, cb) => {
    if (typeof opts === 'function') {
      return opts(null, records[0].address, records[0].family);
    }
    if (opts?.all) {
      return cb(null, records);
    }
    return cb(null, records[0].address, records[0].family);
  };
}

function decodeStream(res) {
  const encoding = String(res.headers['content-encoding'] ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (encoding === 'gzip' || encoding === 'x-gzip') return res.pipe(zlib.createGunzip());
  if (encoding === 'deflate') return res.pipe(zlib.createInflate());
  if (encoding === 'br') return res.pipe(zlib.createBrotliDecompress());
  if (encoding === 'zstd' && typeof zlib.createZstdDecompress === 'function') {
    return res.pipe(zlib.createZstdDecompress());
  }
  return res;
}

function requestPinned(url, records, { method, headers, body, maxBytes, signal }) {
  const transport = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const req = transport.request(
      url,
      {
        method,
        headers,
        lookup: pinnedLookup(records),
        signal,
      },
      (res) => {
        const status = res.statusCode ?? 500;
        if (status >= 300 && status < 400) {
          res.resume();
          if (settled) return;
          settled = true;
          resolve({
            status,
            headers: res.headers,
            buffer: Buffer.alloc(0),
          });
          return;
        }

        const declared = Number(res.headers['content-length'] ?? 0);
        if (declared > maxBytes) {
          res.destroy();
          return fail(new Error('Response is too large'));
        }

        const stream = decodeStream(res);
        const chunks = [];
        let total = 0;

        stream.on('data', (chunk) => {
          total += chunk.byteLength;
          if (total > maxBytes) {
            stream.destroy();
            res.destroy();
            fail(new Error('Response is too large'));
            return;
          }
          chunks.push(chunk);
        });

        stream.on('end', () => {
          if (settled) return;
          settled = true;
          resolve({
            status,
            headers: res.headers,
            buffer: Buffer.concat(chunks),
          });
        });

        stream.on('error', (err) => fail(err));
        res.on('error', (err) => fail(err));
      }
    );

    req.on('error', (err) => fail(err));
    if (body !== undefined) req.write(body);
    req.end();
  });
}

/**
 * HTTP(S) fetch with IP pinning (blocks DNS rebinding), allow-list check on
 * every redirect hop, a byte cap and a timeout.
 */
export async function safeFetch(rawUrl, options = {}) {
  const {
    maxBytes = 8 * 1024 * 1024,
    timeoutMs = 20_000,
    accept = '*/*',
    userAgent = 'Feedwire/2.0 (+self-hosted RSS reader)',
    method = 'GET',
    body = undefined,
    headers: extraHeaders = {},
  } = options;

  let target = await resolvePublicTarget(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      let response;
      try {
        response = await requestPinned(target.url, target.records, {
          method,
          body,
          maxBytes,
          signal: controller.signal,
          headers: {
            accept,
            'accept-encoding': 'gzip, deflate, br',
            'user-agent': userAgent,
            ...extraHeaders,
          },
        });
      } catch (error) {
        if (error?.message === 'Response is too large') throw error;
        throw new Error(
          timedOut
            ? 'Request timed out'
            : `Could not reach the server: ${error.message}`
        );
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.location;
        if (!location) {
          return {
            status: response.status,
            buffer: Buffer.alloc(0),
            contentType: '',
            finalUrl: target.url.toString(),
          };
        }
        const nextUrl = new URL(
          Array.isArray(location) ? location[0] : location,
          target.url
        ).toString();
        target = await resolvePublicTarget(nextUrl);
        continue;
      }

      return {
        status: response.status,
        buffer: response.buffer,
        contentType: String(response.headers['content-type'] ?? ''),
        finalUrl: target.url.toString(),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('Too many redirects');
}
