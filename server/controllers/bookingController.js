const mongoose = require('mongoose')
const Agent = require('../models/Agent')
const Booking = require('../models/Booking')
const Worker = require('../models/Worker')
const { canTransitionBooking } = require('../services/bookingPolicy')
const { postSystemMessage, seedBookingMessage } = require('../services/chatService')

const bookingDetails = [
  { path: 'customer', select: 'name' },
  { path: 'worker', select: 'category profession expectedWage workingAreas user displayName', populate: { path: 'user', select: 'name' } },
]

const createBooking = async (req, res) => {
  const { workerId, hiringMethod = 'DIRECT', requestedDate, message = '' } = req.body
  if (!mongoose.Types.ObjectId.isValid(workerId)) {
    return res.status(400).json({ success: false, message: 'A valid worker ID is required' })
  }
  if (!['DIRECT', 'AGENT_ASSISTED'].includes(hiringMethod)) {
    return res.status(400).json({ success: false, message: 'Invalid hiring method' })
  }
  if (typeof message !== 'string' || message.length > 1000) {
    return res.status(400).json({ success: false, message: 'Message must be 1000 characters or fewer' })
  }
  let date = null
  if (requestedDate !== undefined && requestedDate !== null && requestedDate !== '') {
    if (typeof requestedDate !== 'string') {
      return res.status(400).json({ success: false, message: 'Requested date must be a date string' })
    }
    date = new Date(requestedDate)
    if (Number.isNaN(date.getTime()) || date.getTime() < Date.now()) {
      return res.status(400).json({ success: false, message: 'Requested date must be a valid future date' })
    }
  }

  try {
    const worker = await Worker.findOne({ _id: workerId, isActive: true, availability: 'AVAILABLE' })
    if (!worker) return res.status(404).json({ success: false, message: 'Available worker not found' })
    // A worker without an account (no phone/smartphone) cannot receive a
    // direct request; the booking must go through their agent.
    if (hiringMethod === 'DIRECT' && !worker.user) {
      return res.status(400).json({
        success: false,
        message: 'This worker has no account and must be booked through their agent',
      })
    }
    let assignedAgent = null
    if (hiringMethod === 'AGENT_ASSISTED') {
      if (!worker.agent) {
        return res.status(400).json({ success: false, message: 'This worker is not assigned to an agent' })
      }
      assignedAgent = await Agent.findOne({
        _id: worker.agent,
        isActive: true,
        isApproved: true,
      }).populate({ path: 'user', match: { isActive: true }, select: '_id' })
      if (!assignedAgent || !assignedAgent.user) {
        return res.status(400).json({ success: false, message: 'The worker agent is not currently available' })
      }
    }

    const booking = await Booking.create({
      customer: req.user._id,
      worker: worker._id,
      agent: assignedAgent ? assignedAgent._id : null,
      hiringMethod,
      requestedDate: date,
      message: message.trim(),
      statusHistory: [{ status: 'PENDING', changedBy: req.user._id }],
    })
    // Chat opens with the booking: system note first, then the customer's
    // booking message as the first chat message.
    await postSystemMessage(booking, 'PENDING', req.user._id)
    await seedBookingMessage(booking, req.user._id, message)
    return res.status(201).json({ success: true, booking })
  } catch (error) {
    console.error('Booking create error:', error.message)
    return res.status(500).json({ success: false, message: 'Booking request failed' })
  }
}

const getMyBookings = async (req, res) => {
  try {
    let filter
    if (req.user.role === 'CUSTOMER') {
      filter = { customer: req.user._id }
    } else if (req.user.role === 'WORKER') {
      const worker = await Worker.findOne({ user: req.user._id }).select('_id')
      if (!worker) return res.status(200).json({ success: true, bookings: [] })
      filter = { worker: worker._id }
    } else if (req.user.role === 'AGENT') {
      const agent = await Agent.findOne({ user: req.user._id }).select('_id')
      if (!agent) return res.status(200).json({ success: true, bookings: [] })
      filter = { agent: agent._id }
    } else {
      return res.status(403).json({ success: false, message: 'Role cannot access booking history' })
    }

    const bookings = await Booking.find(filter)
      .populate(bookingDetails)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
    return res.status(200).json({ success: true, bookings })
  } catch (error) {
    console.error('Booking history error:', error.message)
    return res.status(500).json({ success: false, message: 'Booking history lookup failed' })
  }
}

const getBooking = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid booking ID' })
  }
  try {
    const booking = await Booking.findById(req.params.id).populate(bookingDetails)
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' })

    let allowed = booking.customer.equals(req.user._id)
    if (!allowed && req.user.role === 'WORKER') {
      const worker = await Worker.findOne({ user: req.user._id }).select('_id')
      allowed = Boolean(worker && booking.worker.equals(worker._id))
    }
    if (!allowed && req.user.role === 'AGENT') {
      const agent = await Agent.findOne({ user: req.user._id }).select('_id')
      allowed = Boolean(agent && booking.agent && booking.agent.equals(agent._id))
    }
    if (!allowed) return res.status(403).json({ success: false, message: 'Not authorized to view this booking' })
    return res.status(200).json({ success: true, booking })
  } catch (error) {
    console.error('Booking lookup error:', error.message)
    return res.status(500).json({ success: false, message: 'Booking lookup failed' })
  }
}

const updateBookingStatus = async (req, res) => {
  const { status } = req.body
  const allowedStatuses = ['WORKER_CONTACTED', 'ACCEPTED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid booking status' })
  }
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid booking ID' })
  }

  try {
    const booking = await Booking.findById(req.params.id)
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' })

    let worker = null
    let agent = null
    if (req.user.role === 'WORKER') {
      worker = await Worker.findOne({ user: req.user._id }).select('_id')
    } else if (req.user.role === 'AGENT') {
      agent = await Agent.findOne({ user: req.user._id }).select('_id isApproved isActive')
    }
    const validTransition = canTransitionBooking({
      role: req.user.role,
      userId: req.user._id,
      booking,
      worker,
      agent,
      nextStatus: status,
    })

    if (!validTransition) {
      return res.status(403).json({
        success: false,
        message: 'This status transition is not permitted for your account',
      })
    }

    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: booking.status },
      {
        $set: { status },
        $push: { statusHistory: { status, changedBy: req.user._id, changedAt: new Date() } },
      },
      { new: true, runValidators: true }
    )
    if (!updated) {
      return res.status(409).json({ success: false, message: 'Booking changed concurrently; reload and retry' })
    }
    await postSystemMessage(updated, status, req.user._id)
    return res.status(200).json({ success: true, booking: updated })
  } catch (error) {
    console.error('Booking status update error:', error.message)
    return res.status(500).json({ success: false, message: 'Booking status update failed' })
  }
}

module.exports = { createBooking, getMyBookings, getBooking, updateBookingStatus }
