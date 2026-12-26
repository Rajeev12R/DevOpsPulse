import mongoose from 'mongoose';

const workerHeartbeatSchema = new mongoose.Schema(
  {
    workerId: {
      type: String,
      required: true,
      unique: true,
      default: 'primary-worker',
    },
    status: {
      type: String,
      enum: ['RUNNING', 'IDLE', 'ERROR', 'STOPPED'],
      default: 'RUNNING',
    },
    startedAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    lastBeatAt: {
      type: Date,
      required: true,
      default: () => new Date(),
    },
    lastRunDurationMs: {
      type: Number,
      default: 0,
    },
    checksExecutedTotal: {
      type: Number,
      default: 0,
    },
    lastBatchSize: {
      type: Number,
      default: 0,
    },
    lastError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const WorkerHeartbeat = mongoose.model('WorkerHeartbeat', workerHeartbeatSchema);
