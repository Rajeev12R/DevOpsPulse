import axios from 'axios';
import { validateSafeUrl } from '../utils/ssrfGuard.js';

/**
 * Executes an HTTP health check against a service with:
 * - SSRF validation before request
 * - Redirect blocking (maxRedirects: 0)
 * - High-resolution response timer (process.hrtime.bigint)
 * - Strict timeout enforcement
 * - Status code & optional body substring validation
 */
export async function executeHttpHealthCheck(service) {
  const startNs = process.hrtime.bigint();
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), service.timeoutMs);

  try {
    const safeUrl = await validateSafeUrl(service.url, { resolveDns: true });

    const response = await axios.request({
      url: safeUrl,
      method: service.method || 'GET',
      timeout: service.timeoutMs,
      signal: controller.signal,
      maxRedirects: 0,
      validateStatus: () => true,
      headers: {
        'User-Agent': 'DevOpsPulse-Monitor/1.0',
        Accept: 'application/json, text/plain, */*',
      },
      responseType: 'text',
      transformResponse: [(data) => data],
    });

    const elapsedMs = Math.max(1, Math.round(Number(process.hrtime.bigint() - startNs) / 1e6));
    const statusCode = response.status;
    const expectedStatus = service.expectedStatus ?? 200;

    if (statusCode >= 300 && statusCode < 400 && expectedStatus !== statusCode) {
      return {
        outcome: 'failure',
        isHealthy: false,
        isDegraded: false,
        statusCode,
        responseTimeMs: elapsedMs,
        errorMessage: `Unexpected HTTP redirect (${statusCode}) blocked by security policy`,
        failureReason: `Redirect status ${statusCode} does not match expected ${expectedStatus}`,
      };
    }

    if (statusCode !== expectedStatus) {
      return {
        outcome: 'failure',
        isHealthy: false,
        isDegraded: false,
        statusCode,
        responseTimeMs: elapsedMs,
        errorMessage: `HTTP ${statusCode} received (expected ${expectedStatus})`,
        failureReason: `Status mismatch: got ${statusCode}, expected ${expectedStatus}`,
      };
    }

    if (service.expectedBodySubstring) {
      const bodyStr = typeof response.data === 'string' ? response.data : String(response.data ?? '');
      if (!bodyStr.includes(service.expectedBodySubstring)) {
        return {
          outcome: 'failure',
          isHealthy: false,
          isDegraded: false,
          statusCode,
          responseTimeMs: elapsedMs,
          errorMessage: `Response body missing required substring "${service.expectedBodySubstring}"`,
          failureReason: 'Body assertion failed',
        };
      }
    }

    const degradedThreshold = service.degradedLatencyMs ?? 2000;
    const isDegraded = elapsedMs >= degradedThreshold;

    return {
      outcome: 'success',
      isHealthy: true,
      isDegraded,
      statusCode,
      responseTimeMs: elapsedMs,
      errorMessage: null,
      failureReason: null,
    };
  } catch (err) {
    const elapsedMs = Math.max(1, Math.round(Number(process.hrtime.bigint() - startNs) / 1e6));
    const isTimeout =
      err.name === 'AbortError' ||
      err.code === 'ECONNABORTED' ||
      err.code === 'ERR_CANCELED' ||
      err.code === 'ETIMEDOUT';

    return {
      outcome: isTimeout ? 'timeout' : 'failure',
      isHealthy: false,
      isDegraded: false,
      statusCode: err.response?.status ?? null,
      responseTimeMs: elapsedMs,
      errorMessage: isTimeout
        ? `Request timed out after ${service.timeoutMs}ms`
        : err.message || 'Connection error',
      failureReason: isTimeout ? 'Request timeout' : err.code || 'Network/SSRF error',
    };
  } finally {
    clearTimeout(timeoutHandle);
  }
}
