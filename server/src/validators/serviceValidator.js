import { HTTP_METHODS } from '../models/Service.js';
import { AppError } from '../utils/errors.js';
import { validateSafeUrl } from '../utils/ssrfGuard.js';

function assertNumberInRange(value, field, min, max) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    throw new AppError(`${field} must be a number between ${min} and ${max}`, 400, 'VALIDATION_ERROR');
  }
  return num;
}

export async function validateServiceInput(body, { isUpdate = false, ssrfOptions = {} } = {}) {
  const payload = {};

  if (!isUpdate || body.name !== undefined) {
    if (!body.name || typeof body.name !== 'string' || body.name.trim().length < 2) {
      throw new AppError('Service name must be at least 2 characters', 400, 'VALIDATION_ERROR');
    }
    payload.name = body.name.trim();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== 'string' || body.description.length > 500) {
      throw new AppError('Description cannot exceed 500 characters', 400, 'VALIDATION_ERROR');
    }
    payload.description = body.description.trim();
  }

  if (!isUpdate || body.url !== undefined) {
    if (!body.url || typeof body.url !== 'string') {
      throw new AppError('Health-check URL is required', 400, 'VALIDATION_ERROR');
    }
    payload.url = await validateSafeUrl(body.url.trim(), ssrfOptions);
  }

  if (body.method !== undefined) {
    const method = String(body.method).toUpperCase();
    if (!HTTP_METHODS.includes(method)) {
      throw new AppError(`HTTP method must be one of: ${HTTP_METHODS.join(', ')}`, 400, 'VALIDATION_ERROR');
    }
    payload.method = method;
  }

  if (body.expectedStatus !== undefined) {
    payload.expectedStatus = assertNumberInRange(body.expectedStatus, 'expectedStatus', 100, 599);
  }

  if (body.expectedBodySubstring !== undefined) {
    if (typeof body.expectedBodySubstring !== 'string' || body.expectedBodySubstring.length > 200) {
      throw new AppError('expectedBodySubstring cannot exceed 200 characters', 400, 'VALIDATION_ERROR');
    }
    payload.expectedBodySubstring = body.expectedBodySubstring.trim();
  }

  if (body.degradedLatencyMs !== undefined) {
    payload.degradedLatencyMs = assertNumberInRange(body.degradedLatencyMs, 'degradedLatencyMs', 100, 60000);
  }

  if (body.intervalSeconds !== undefined) {
    payload.intervalSeconds = assertNumberInRange(body.intervalSeconds, 'intervalSeconds', 10, 3600);
  }

  if (body.timeoutMs !== undefined) {
    payload.timeoutMs = assertNumberInRange(body.timeoutMs, 'timeoutMs', 500, 30000);
  }

  if (body.failureThreshold !== undefined) {
    payload.failureThreshold = assertNumberInRange(body.failureThreshold, 'failureThreshold', 1, 20);
  }

  if (body.recoveryThreshold !== undefined) {
    payload.recoveryThreshold = assertNumberInRange(body.recoveryThreshold, 'recoveryThreshold', 1, 20);
  }

  if (body.isEnabled !== undefined) {
    payload.isEnabled = Boolean(body.isEnabled);
  }

  return payload;
}
