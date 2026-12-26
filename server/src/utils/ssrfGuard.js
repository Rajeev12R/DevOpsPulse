import dns from 'node:dns/promises';
import net from 'node:net';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  '169.254.169.254',
  '0.0.0.0',
  '::1',
  '::',
]);

function ipv4ToInt(ip) {
  return ip.split('.').reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

function isInCidr4(ip, baseIp, prefixLength) {
  const mask = prefixLength === 0 ? 0 : (~0 << (32 - prefixLength)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(baseIp) & mask);
}

function intToIpv4(num) {
  return [
    (num >>> 24) & 0xff,
    (num >>> 16) & 0xff,
    (num >>> 8) & 0xff,
    num & 0xff,
  ].join('.');
}

function expandIpv6ToGroups(ip) {
  let clean = ip.toLowerCase().split('%')[0];

  const lastColon = clean.lastIndexOf(':');
  if (lastColon !== -1 && clean.slice(lastColon + 1).includes('.')) {
    const ipv4Part = clean.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) return null;
    const v4Int = ipv4ToInt(ipv4Part);
    const hi = ((v4Int >>> 16) & 0xffff).toString(16);
    const lo = (v4Int & 0xffff).toString(16);
    clean = `${clean.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const parts = clean.split('::');
  if (parts.length > 2) return null;

  const left = parts[0] ? parts[0].split(':').filter(Boolean) : [];
  const right = parts[1] ? parts[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (parts.length === 1 && missing !== 0) return null;
  if (parts.length === 2 && missing < 0) return null;

  const hexGroups = [...left, ...Array(Math.max(0, missing)).fill('0'), ...right];
  if (hexGroups.length !== 8) return null;

  const groups = hexGroups.map((g) => Number.parseInt(g, 16));
  if (groups.some((n) => Number.isNaN(n) || n < 0 || n > 0xffff)) return null;
  return groups;
}

export function isPrivateOrReservedIp(ip) {
  if (!ip) return true;

  if (net.isIPv4(ip)) {
    return (
      isInCidr4(ip, '0.0.0.0', 8) || // Current network
      isInCidr4(ip, '10.0.0.0', 8) || // RFC1918 private
      isInCidr4(ip, '100.64.0.0', 10) || // Carrier-grade NAT
      isInCidr4(ip, '127.0.0.0', 8) || // Loopback
      isInCidr4(ip, '169.254.0.0', 16) || // Link-local / Cloud metadata
      isInCidr4(ip, '172.16.0.0', 12) || // RFC1918 private
      isInCidr4(ip, '192.0.0.0', 24) || // IETF protocol assignments
      isInCidr4(ip, '192.0.2.0', 24) || // TEST-NET-1
      isInCidr4(ip, '192.168.0.0', 16) || // RFC1918 private
      isInCidr4(ip, '198.18.0.0', 15) || // Benchmarking
      isInCidr4(ip, '198.51.100.0', 24) || // TEST-NET-2
      isInCidr4(ip, '203.0.113.0', 24) || // TEST-NET-3
      isInCidr4(ip, '224.0.0.0', 4) || // Multicast
      isInCidr4(ip, '240.0.0.0', 4) // Reserved
    );
  }

  if (net.isIPv6(ip)) {
    const groups = expandIpv6ToGroups(ip);
    if (!groups) return true;

    const allZeroPrefix6 = groups.slice(0, 6).every((g) => g === 0);
    if (allZeroPrefix6 && groups[6] === 0 && (groups[7] === 0 || groups[7] === 1)) {
      return true;
    }

    const isV4Compat = allZeroPrefix6;
    const isV4Mapped = groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff;
    if (isV4Compat || isV4Mapped) {
      const embeddedV4 = intToIpv4(((groups[6] << 16) | groups[7]) >>> 0);
      return isPrivateOrReservedIp(embeddedV4);
    }

    // RFC 6052 NAT64 well-known prefix (64:ff9b::/96) & local-use (64:ff9b:1::/48)
    if (groups[0] === 0x0064 && groups[1] === 0xff9b) {
      if (groups.slice(2, 6).every((g) => g === 0)) {
        const embeddedV4 = intToIpv4(((groups[6] << 16) | groups[7]) >>> 0);
        return isPrivateOrReservedIp(embeddedV4);
      }
      if (groups[2] === 0x0001) return true;
    }

    // 6to4 (2002::/16) embeds IPv4 in groups[1] and groups[2]
    if (groups[0] === 0x2002) {
      const embeddedV4 = intToIpv4(((groups[1] << 16) | groups[2]) >>> 0);
      if (isPrivateOrReservedIp(embeddedV4)) return true;
    }

    // Documentation prefix (2001:db8::/32)
    if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true;

    // Unique local (fc00::/7), Link-local (fe80::/10), Multicast (ff00::/8)
    if ((groups[0] & 0xfe00) === 0xfc00) return true;
    if ((groups[0] & 0xffc0) === 0xfe80) return true;
    if ((groups[0] & 0xff00) === 0xff00) return true;

    return false;
  }

  return true;
}

/**
 * Validates a user-supplied URL for syntax, allowed scheme, and SSRF safety.
 * By default blocks localhost, private IPv4/IPv6 ranges, and cloud metadata endpoints.
 * When `allowLocalhost` is true (controlled by ALLOW_LOCALHOST_MONITORING),
 * loopback addresses are permitted for local development/testing while still blocking
 * cloud metadata and non-loopback private networks.
 */
export async function validateSafeUrl(rawUrl, { resolveDns = true, allowLocalhost = env.allowLocalhostMonitoring } = {}) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError('Invalid URL format', 400, 'INVALID_URL');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new AppError('Only HTTP and HTTPS protocols are allowed', 400, 'INVALID_URL_PROTOCOL');
  }

  if (parsed.username || parsed.password) {
    throw new AppError('URLs must not contain embedded credentials', 400, 'INVALID_URL_CREDENTIALS');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

  const isExplicitLocalhost =
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';

  if (!allowLocalhost && (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal'))) {
    throw new AppError('Target hostname is blocked by SSRF policy', 400, 'SSRF_BLOCKED_HOST');
  }

  if (allowLocalhost && isExplicitLocalhost) {
    return parsed.toString();
  }

  // Always block cloud metadata even if allowLocalhost is enabled
  if (hostname === '169.254.169.254' || hostname === 'metadata.google.internal' || hostname === 'metadata.goog') {
    throw new AppError('Cloud metadata endpoints are blocked', 400, 'SSRF_BLOCKED_METADATA');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new AppError('Private or reserved IP addresses are blocked by SSRF policy', 400, 'SSRF_BLOCKED_IP');
    }
    return parsed.toString();
  }

  if (resolveDns) {
    let records;
    try {
      records = await dns.lookup(hostname, { all: true });
    } catch {
      throw new AppError(`Unable to resolve hostname: ${hostname}`, 400, 'DNS_RESOLUTION_FAILED');
    }

    if (!records || records.length === 0) {
      throw new AppError(`No DNS records found for hostname: ${hostname}`, 400, 'DNS_RESOLUTION_FAILED');
    }

    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        throw new AppError(
          'Hostname resolves to a private or reserved IP address blocked by SSRF policy',
          400,
          'SSRF_BLOCKED_DNS_IP'
        );
      }
    }
  }

  return parsed.toString();
}
