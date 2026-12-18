const mongoose = require('mongoose')

const locationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true, maxlength: 100 },
    city: { type: String, trim: true, default: 'Chattogram' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
)

module.exports = mongoose.model('Location', locationSchema)