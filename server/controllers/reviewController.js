const mongoose = require('mongoose')
const Booking = require('../models/Booking')
const Review = require('../models/Review')

const createReview = async (req, res) => {
  const { bookingId, rating, comment = '' } = req.body
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    return res.status(400).json({ success: false, message: 'A valid booking ID is required' })
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ success: false, message: 'Rating must be an integer from 1 to 5' })
  }
  if (typeof comment !== 'string' || comment.length > 1000) {
    return res.status(400).json({ success: false, message: 'Comment must be 1000 characters or fewer' })
  }

  try {
    const booking = await Booking.findOne({
      _id: bookingId,
      customer: req.user._id,
      status: 'COMPLETED',
    })
    if (!booking) {
      return res.status(403).json({ success: false, message: 'Only completed bookings can be reviewed' })
    }
    const review = await Review.create({
      booking: booking._id,
      customer: req.user._id,
      worker: booking.worker,
      rating,
      comment: comment.trim(),
    })
    return res.status(201).json({
      success: true,
      message: 'Review submitted for moderation',
      review,
    })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'This booking has already been reviewed' })
    }
    console.error('Review submission error:', error.message)
    return res.status(500).json({ success: false, message: 'Review submission failed' })
  }
}

module.exports = { createReview }
