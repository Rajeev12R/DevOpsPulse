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

export function isPrivateOrReservedIp(ip) {
  if (!ip) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (ip.toLowerCase().startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIp(mapped);
    }
  }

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
    const normalized = ip.toLowerCase();
    if (normalized === '::' || normalized === '::1') return true;
    // Unique local addresses (fc00::/7)
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    // Link-local (fe80::/10)
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true;
    }
    // Multicast (ff00::/8)
    if (normalized.startsWith('ff')) return true;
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
