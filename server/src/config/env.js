import dotenv from 'dotenv';

dotenv.config();

const parseNumber = (val, fallback) => {
  const parsed = Number(val);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseNumber(process.env.PORT, 5001),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/devopspulse',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'test-jwt-secret-key-for-vitest-only' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  workerTickIntervalSeconds: parseNumber(process.env.WORKER_TICK_INTERVAL_SECONDS, 5),
  workerConcurrency: parseNumber(process.env.WORKER_CONCURRENCY, 5),
  checkRetentionDays: parseNumber(process.env.CHECK_RETENTION_DAYS, 30),
  get allowLocalhostMonitoring() {
    return process.env.ALLOW_LOCALHOST_MONITORING === 'true';
  },
  rateLimitWindowMs: parseNumber(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMaxRequests: parseNumber(process.env.RATE_LIMIT_MAX_REQUESTS, 300),
  authRateLimitMax: parseNumber(process.env.AUTH_RATE_LIMIT_MAX, 20),
};

export function validateEnv() {
  if (!env.jwtSecret || env.jwtSecret.length < 16) {
    throw new Error('JWT_SECRET must be set and at least 16 characters long.');
  }
}
