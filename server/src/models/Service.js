import mongoose from 'mongoose';

export const SERVICE_STATUSES = ['UP', 'DEGRADED', 'DOWN', 'PAUSED'];
export const HTTP_METHODS = ['GET', 'HEAD', 'POST'];

const serviceSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [100, 'Service name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    url: {
      type: String,
      required: [true, 'Health-check URL is required'],
      trim: true,
      maxlength: [2048, 'URL cannot exceed 2048 characters'],
    },
    method: {
      type: String,
      enum: HTTP_METHODS,
      default: 'GET',
      uppercase: true,
    },
    expectedStatus: {
      type: Number,
      default: 200,
      min: [100, 'Expected status must be between 100 and 599'],
      max: [599, 'Expected status must be between 100 and 599'],
    },
    expectedBodySubstring: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Expected body substring cannot exceed 200 characters'],
    },
    degradedLatencyMs: {
      type: Number,
      default: 2000,
      min: [100, 'Degraded latency threshold must be at least 100ms'],
      max: [60000, 'Degraded latency threshold cannot exceed 60000ms'],
    },
    intervalSeconds: {
      type: Number,
      default: 30,
      min: [10, 'Monitoring interval must be at least 10 seconds'],
      max: [3600, 'Monitoring interval cannot exceed 3600 seconds'],
    },
    timeoutMs: {
      type: Number,
      default: 5000,
      min: [500, 'Timeout must be at least 500ms'],
      max: [30000, 'Timeout cannot exceed 30000ms'],
    },
    failureThreshold: {
      type: Number,
      default: 3,
      min: [1, 'Failure threshold must be at least 1'],
      max: [20, 'Failure threshold cannot exceed 20'],
    },
    recoveryThreshold: {
      type: Number,
      default: 2,
      min: [1, 'Recovery threshold must be at least 1'],
      max: [20, 'Recovery threshold cannot exceed 20'],
    },
    isEnabled: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: SERVICE_STATUSES,
      default: 'UP',
    },
    consecutiveFailures: {
      type: Number,
      default: 0,
      min: 0,
    },
    consecutiveSuccesses: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastCheckedAt: {
      type: Date,
      default: null,
    },
    lastSuccessfulCheckAt: {
      type: Date,
      default: null,
    },
    nextCheckAt: {
      type: Date,
      default: () => new Date(),
    },
    lastResponseTimeMs: {
      type: Number,
      default: null,
    },
    lastStatusCode: {
      type: Number,
      default: null,
    },
    lastError: {
      type: String,
      default: null,
    },
    isChecking: {
      type: Boolean,
      default: false,
    },
    lockExpiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

serviceSchema.index({ owner: 1, createdAt: -1 });
serviceSchema.index({ owner: 1, status: 1 });
serviceSchema.index({ isEnabled: 1, nextCheckAt: 1, isChecking: 1 });

export const Service = mongoose.model('Service', serviceSchema);
