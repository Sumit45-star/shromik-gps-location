const mongoose = require('mongoose')

// One chat thread per booking: the thread exists only because a booking
// exists, so there is no separate conversation collection. Participants are
// derived from the booking (customer + worker, or customer + agent for
// agent-assisted bookings) and checked on every read/write.
const messageSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    // The user who sent it. For system messages this is the user whose
    // action caused the event (so unread counts work the same way).
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: ['USER', 'SYSTEM'],
      default: 'USER',
    },
    // System messages store a key only; the client renders the text in the
    // viewer's language so Bangla/English purity holds.
    systemKey: {
      type: String,
      enum: [
        'BOOKING_PENDING',
        'BOOKING_WORKER_CONTACTED',
        'BOOKING_ACCEPTED',
        'BOOKING_REJECTED',
        'BOOKING_IN_PROGRESS',
        'BOOKING_COMPLETED',
        'BOOKING_CANCELLED',
      ],
      default: null,
    },
    body: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    readBy: {
      type: [
        {
          user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
          readAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
)

messageSchema.index({ booking: 1, createdAt: 1 })

module.exports = mongoose.model('Message', messageSchema)
