const mongoose = require('mongoose')

const bookingSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Worker',
      required: true,
      index: true,
    },
    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      default: null,
    },
    hiringMethod: {
      type: String,
      enum: ['DIRECT', 'AGENT_ASSISTED'],
      required: true,
    },
    requestedDate: {
      type: Date,
      default: null,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    status: {
      type: String,
      enum: [
        'PENDING',
        'WORKER_CONTACTED',
        'ACCEPTED',
        'REJECTED',
        'IN_PROGRESS',
        'COMPLETED',
        'CANCELLED',
      ],
      default: 'PENDING',
      index: true,
    },
    statusHistory: {
      type: [
        {
          status: {
            type: String,
            enum: [
              'PENDING',
              'WORKER_CONTACTED',
              'ACCEPTED',
              'REJECTED',
              'IN_PROGRESS',
              'COMPLETED',
              'CANCELLED',
            ],
          },
          changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          changedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
)

// Agent booking queues and per-user histories filter + sort by these.
bookingSchema.index({ agent: 1, status: 1 })
bookingSchema.index({ customer: 1, createdAt: -1 })
bookingSchema.index({ worker: 1, createdAt: -1 })

module.exports = mongoose.model('Booking', bookingSchema)