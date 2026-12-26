import mongoose from 'mongoose';

export const INCIDENT_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'];
export const INCIDENT_SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const activityItemSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
    },
    actor: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    timestamp: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentNumber: {
      type: String,
      required: true,
      unique: true,
    },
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
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      default: '',
      maxlength: 2000,
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      default: 'HIGH',
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'OPEN',
    },
    detectedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    rootCause: {
      type: String,
      default: '',
    },
    resolutionNote: {
      type: String,
      default: '',
    },
    resolvedBy: {
      type: String,
      enum: ['worker_auto_recovery', 'user_manual', null],
      default: null,
    },
    activityHistory: {
      type: [activityItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.index({ owner: 1, status: 1, detectedAt: -1 });
incidentSchema.index({ owner: 1, severity: 1, detectedAt: -1 });
// Guarantees at most one active (OPEN or ACKNOWLEDGED) incident per service.
incidentSchema.index(
  { service: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['OPEN', 'ACKNOWLEDGED'] } },
  }
);

export const Incident = mongoose.model('Incident', incidentSchema);
