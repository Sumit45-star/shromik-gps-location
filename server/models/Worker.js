const mongoose = require('mongoose')

const geoPointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: undefined },
  },
  { _id: false }
)

const workerSchema = new mongoose.Schema(
  {
    // Optional: workers without a phone/smartphone have no account. An
    // approved agent creates and manages their profile instead. The field
    // is left absent (not null) for them: a sparse unique index skips
    // missing fields but still indexes explicit nulls, which would allow
    // only one account-less worker.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
      sparse: true,
    },
    // Name shown publicly for account-less (agent-managed) workers. Workers
    // with an account display their account name instead.
    displayName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    // Optional contact number for account-less workers (kept private;
    // never returned by the public worker search).
    contactPhone: {
      type: String,
      trim: true,
      maxlength: 32,
      default: '',
    },
    // The worker agreed (in person, via the agent) to be listed and managed
    // by their agent.
    agentConsent: {
      type: Boolean,
      default: false,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      default: 'General Laborer',
    },
    profession: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      default: 'General Laborer',
    },
    // All professions/services chosen from the canonical list; `profession`
    // mirrors the first one for display and older clients/search.
    professions: {
      type: [String],
      default: [],
    },
    skills: {
      type: [String],
      default: [],
    },
    expectedWage: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    workingAreas: {
      type: [String],
      default: [],
    },
    // Free-text address typed by the worker in the dashboard (kept private;
    // never returned by the public worker search).
    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    // Canonical area (Bangla name from the included area list) auto-matched
    // from the typed address/working areas, even with misspellings.
    canonicalArea: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    // GeoJSON coordinates are stored as [longitude, latitude].
    // Absent until GPS is shared; an empty subdocument would break the
    // 2dsphere index on first profile creation.
    locationPoint: { type: geoPointSchema, default: undefined },
    // GPS is only shared while the worker keeps this enabled.
    locationSharingEnabled: {
      type: Boolean,
      default: false,
    },
    locationUpdatedAt: {
      type: Date,
      default: null,
    },
    availability: {
      type: String,
      enum: ['AVAILABLE', 'BUSY', 'UNAVAILABLE'],
      default: 'AVAILABLE',
    },
    profileImage: {
      type: String,
      trim: true,
      default: '',
      maxlength: 700000,
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    experienceYears: {
      type: Number,
      min: 0,
      max: 60,
      default: 0,
    },
    agent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Agent',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    ratingAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
)

workerSchema.index({ category: 1, availability: 1, expectedWage: 1 })
workerSchema.index({ workingAreas: 1 })
workerSchema.index({ canonicalArea: 1 })
workerSchema.index({ locationPoint: '2dsphere' })
// Agent dashboards and admin counts look workers up by agent; the public
// list filters active workers and sorts newest first.
workerSchema.index({ agent: 1 })
workerSchema.index({ isActive: 1, createdAt: -1 })

module.exports = mongoose.model('Worker', workerSchema)