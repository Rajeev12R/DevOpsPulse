import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { SERVICE_STATUSES } from './Service.js';

export const CHECK_OUTCOMES = ['success', 'failure', 'timeout'];

const checkResultSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    checkedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    outcome: {
      type: String,
      enum: CHECK_OUTCOMES,
      required: true,
    },
    statusCode: {
      type: Number,
      default: null,
    },
    responseTimeMs: {
      type: Number,
      required: true,
      min: 0,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    failureReason: {
      type: String,
      default: null,
    },
    serviceStatusAfter: {
      type: String,
      enum: SERVICE_STATUSES,
      required: true,
    },
    isHealthy: {
      type: Boolean,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

checkResultSchema.index({ service: 1, checkedAt: -1 });
checkResultSchema.index({ owner: 1, checkedAt: -1 });
// TTL retention index: automatically removes raw check telemetry after configured days
// while preserving historical Incidents indefinitely.
checkResultSchema.index(
  { checkedAt: 1 },
  { expireAfterSeconds: env.checkRetentionDays * 24 * 60 * 60 }
);

export const CheckResult = mongoose.model('CheckResult', checkResultSchema);
