const mongoose = require('mongoose')
const Agent = require('../models/Agent')
const Booking = require('../models/Booking')
const Category = require('../models/Category')
const Location = require('../models/Location')
const Review = require('../models/Review')
const User = require('../models/User')
const Worker = require('../models/Worker')

const listCategories = async (req, res) => {
  const categories = await Category.find({ isActive: true }).select('name nameEn').sort({ name: 1 }).lean()
  return res.status(200).json({ success: true, categories })
}

const listLocations = async (req, res) => {
  const locations = await Location.find({ isActive: true }).select('name city').sort({ name: 1 }).lean()
  return res.status(200).json({ success: true, locations })
}

const getStats = async (req, res) => {
  try {
    const [
      users, workers, bookings, pendingReviews, pendingAgents,
      customers, workerUsers, agentUsers,
      directWorkers, agentManagedWorkers, offlineWorkers,
      bookingStatusRows,
    ] = await Promise.all([
      User.countDocuments(),
      Worker.countDocuments(),
      Booking.countDocuments(),
      Review.countDocuments({ status: 'PENDING' }),
      Agent.countDocuments({ isApproved: false }),
      User.countDocuments({ role: 'CUSTOMER' }),
      User.countDocuments({ role: 'WORKER' }),
      User.countDocuments({ role: 'AGENT' }),
      Worker.countDocuments({ agent: null }),
      Worker.countDocuments({ agent: { $ne: null } }),
      Worker.countDocuments({ user: null }),
      Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ])
    const bookingsByStatus = {
      PENDING: 0, WORKER_CONTACTED: 0, ACCEPTED: 0, REJECTED: 0,
      IN_PROGRESS: 0, COMPLETED: 0, CANCELLED: 0,
    }
    for (const row of bookingStatusRows) {
      if (Object.prototype.hasOwnProperty.call(bookingsByStatus, row._id)) {
        bookingsByStatus[row._id] = row.count
      }
    }
    return res.status(200).json({
      success: true,
      stats: {
        users, workers, bookings, pendingReviews, pendingAgents,
        usersByRole: { customers, workers: workerUsers, agents: agentUsers },
        workersByType: {
          direct: directWorkers,
          agentManaged: agentManagedWorkers,
          offline: offlineWorkers,
        },
        bookingsByStatus,
      },
    })
  } catch (error) {
    console.error('Admin stats error:', error.message)
    return res.status(500).json({ success: false, message: 'Statistics lookup failed' })
  }
}

const listUsers = async (req, res) => {
  const page = Number.parseInt(req.query.page || '1', 10)
  const limit = Number.parseInt(req.query.limit || '25', 10)
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ success: false, message: 'Invalid pagination values' })
  }
  const filter = {}
  if (req.query.role) {
    if (!['CUSTOMER', 'WORKER', 'AGENT', 'STAKEHOLDER', 'ADMIN'].includes(req.query.role)) {
      return res.status(400).json({ success: false, message: 'Invalid user role filter' })
    }
    filter.role = req.query.role
  }
  try {
    const [users, total] = await Promise.all([
      User.find(filter).select('name email phone role isVerified isActive createdAt')
        .sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
    ])
    return res.status(200).json({
      success: true,
      users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('Admin user list error:', error.message)
    return res.status(500).json({ success: false, message: 'User list lookup failed' })
  }
}

const listAgents = async (req, res) => {
  const filter = {}
  if (req.query.isApproved !== undefined) {
    if (!['true', 'false'].includes(req.query.isApproved)) {
      return res.status(400).json({ success: false, message: 'isApproved must be true or false' })
    }
    filter.isApproved = req.query.isApproved === 'true'
  }
  try {
    const agents = await Agent.find(filter)
      .populate('user', 'name phone email isActive')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
    const counts = await Worker.aggregate([
      { $match: { agent: { $in: agents.map((agent) => agent._id) } } },
      { $group: { _id: '$agent', count: { $sum: 1 } } },
    ])
    const countByAgent = new Map(counts.map((row) => [String(row._id), row.count]))
    for (const agent of agents) agent.workerCount = countByAgent.get(String(agent._id)) || 0
    return res.status(200).json({ success: true, agents })
  } catch (error) {
    console.error('Admin agent list error:', error.message)
    return res.status(500).json({ success: false, message: 'Agent list lookup failed' })
  }
}

const listWorkers = async (req, res) => {
  try {
    const workers = await Worker.find({})
      .select('category profession expectedWage workingAreas canonicalArea availability isVerified isActive user displayName contactPhone agent')
      .populate('user', 'name phone email isActive')
      .populate({ path: 'agent', select: 'area organizationName user', populate: { path: 'user', select: 'name' } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
    return res.status(200).json({ success: true, workers })
  } catch (error) {
    console.error('Admin worker list error:', error.message)
    return res.status(500).json({ success: false, message: 'Worker list lookup failed' })
  }
}

const listBookings = async (req, res) => {
  const allowedStatuses = [
    'PENDING',
    'WORKER_CONTACTED',
    'ACCEPTED',
    'REJECTED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
  ]
  if (req.query.status && !allowedStatuses.includes(req.query.status)) {
    return res.status(400).json({ success: false, message: 'Invalid booking status filter' })
  }
  try {
    const bookings = await Booking.find(req.query.status ? { status: req.query.status } : {})
      .populate('customer', 'name phone')
      .populate({ path: 'worker', select: 'category profession expectedWage user displayName', populate: { path: 'user', select: 'name phone' } })
      .populate({ path: 'agent', select: 'area organizationName user', populate: { path: 'user', select: 'name' } })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
    return res.status(200).json({ success: true, bookings })
  } catch (error) {
    console.error('Admin booking list error:', error.message)
    return res.status(500).json({ success: false, message: 'Booking list lookup failed' })
  }
}

const updateUserStatus = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid user ID' })
  }
  const updates = {}
  for (const field of ['isActive', 'isVerified']) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      if (typeof req.body[field] !== 'boolean') {
        return res.status(400).json({ success: false, message: `${field} must be a boolean` })
      }
      updates[field] = req.body[field]
    }
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ success: false, message: 'Provide isActive or isVerified' })
  }
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { $set: updates }, {
      new: true,
      runValidators: true,
    }).select('name email phone role isVerified isActive')
    if (!user) return res.status(404).json({ success: false, message: 'User not found' })
    return res.status(200).json({ success: true, user })
  } catch (error) {
    console.error('Admin user update error:', error.message)
    return res.status(500).json({ success: false, message: 'User update failed' })
  }
}

const updateWorkerVerification = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid worker ID' })
  }
  if (typeof req.body.isVerified !== 'boolean') {
    return res.status(400).json({ success: false, message: 'isVerified must be a boolean' })
  }
  try {
    const worker = await Worker.findByIdAndUpdate(
      req.params.id,
      { $set: { isVerified: req.body.isVerified } },
      { new: true, runValidators: true }
    )
    if (!worker) return res.status(404).json({ success: false, message: 'Worker profile not found' })
    return res.status(200).json({ success: true, worker })
  } catch (error) {
    console.error('Worker verification update error:', error.message)
    return res.status(500).json({ success: false, message: 'Worker verification update failed' })
  }
}

const updateWorkerStatus = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid worker ID' })
  }
  if (typeof req.body.isActive !== 'boolean') {
    return res.status(400).json({ success: false, message: 'isActive must be a boolean' })
  }
  try {
    const worker = await Worker.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: req.body.isActive } },
      { new: true, runValidators: true }
    )
    if (!worker) return res.status(404).json({ success: false, message: 'Worker profile not found' })
    return res.status(200).json({ success: true, worker })
  } catch (error) {
    console.error('Worker status update error:', error.message)
    return res.status(500).json({ success: false, message: 'Worker status update failed' })
  }
}

const approveAgent = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid agent ID' })
  }
  if (typeof req.body.isApproved !== 'boolean') {
    return res.status(400).json({ success: false, message: 'isApproved must be a boolean' })
  }
  try {
    const agent = await Agent.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          isApproved: req.body.isApproved,
          approvedAt: req.body.isApproved ? new Date() : null,
          approvedBy: req.body.isApproved ? req.user._id : null,
        },
      },
      { new: true, runValidators: true }
    )
    if (!agent) return res.status(404).json({ success: false, message: 'Agent profile not found' })
    return res.status(200).json({ success: true, agent })
  } catch (error) {
    console.error('Agent approval error:', error.message)
    return res.status(500).json({ success: false, message: 'Agent approval update failed' })
  }
}

const moderateReview = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid review ID' })
  }
  if (!['APPROVED', 'REJECTED'].includes(req.body.status)) {
    return res.status(400).json({ success: false, message: 'Review status must be APPROVED or REJECTED' })
  }
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status } },
      { new: true, runValidators: true }
    )
    if (!review) return res.status(404).json({ success: false, message: 'Review not found' })

    const [rating] = await Review.aggregate([
      { $match: { worker: review.worker, status: 'APPROVED' } },
      { $group: { _id: '$worker', average: { $avg: '$rating' }, count: { $sum: 1 } } },
    ])
    await Worker.findByIdAndUpdate(review.worker, {
      $set: {
        ratingAverage: rating ? Math.round(rating.average * 100) / 100 : 0,
        reviewCount: rating ? rating.count : 0,
      },
    })
    return res.status(200).json({ success: true, review })
  } catch (error) {
    console.error('Review moderation error:', error.message)
    return res.status(500).json({ success: false, message: 'Review moderation failed' })
  }
}

const listPendingReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ status: 'PENDING' })
      .populate('customer', 'name')
      .populate('worker', 'category profession displayName')
      .populate('booking', 'createdAt')
      .sort({ createdAt: 1 })
      .limit(100)
      .lean()
    return res.status(200).json({ success: true, reviews })
  } catch (error) {
    console.error('Pending reviews lookup error:', error.message)
    return res.status(500).json({ success: false, message: 'Pending reviews lookup failed' })
  }
}

const createCategory = async (req, res) => {
  const { name, nameEn = '' } = req.body
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 || typeof nameEn !== 'string' || nameEn.length > 80) {
    return res.status(400).json({ success: false, message: 'Valid category name and optional English name are required' })
  }
  try {
    const category = await Category.create({ name: name.trim(), nameEn: nameEn.trim() })
    return res.status(201).json({ success: true, category })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'Category already exists' })
    console.error('Category create error:', error.message)
    return res.status(500).json({ success: false, message: 'Category create failed' })
  }
}

const createLocation = async (req, res) => {
  const { name, city = 'Chattogram' } = req.body
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 || typeof city !== 'string' || city.length > 100) {
    return res.status(400).json({ success: false, message: 'Valid location name and city are required' })
  }
  try {
    const location = await Location.create({ name: name.trim(), city: city.trim() })
    return res.status(201).json({ success: true, location })
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'Location already exists' })
    console.error('Location create error:', error.message)
    return res.status(500).json({ success: false, message: 'Location create failed' })
  }
}

const updateCatalogStatus = async (req, res, Model, label) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: `Invalid ${label} ID` })
  }
  if (typeof req.body.isActive !== 'boolean') {
    return res.status(400).json({ success: false, message: 'isActive must be a boolean' })
  }
  try {
    const record = await Model.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: req.body.isActive } },
      { new: true, runValidators: true }
    )
    if (!record) return res.status(404).json({ success: false, message: `${label} not found` })
    return res.status(200).json({ success: true, [label.toLowerCase()]: record })
  } catch (error) {
    console.error(`${label} status update error:`, error.message)
    return res.status(500).json({ success: false, message: `${label} status update failed` })
  }
}

const updateCategoryStatus = (req, res) => updateCatalogStatus(req, res, Category, 'Category')
const updateLocationStatus = (req, res) => updateCatalogStatus(req, res, Location, 'Location')

module.exports = {
  listCategories,
  listLocations,
  getStats,
  listUsers,
  listAgents,
  listWorkers,
  listBookings,
  updateUserStatus,
  updateWorkerVerification,
  updateWorkerStatus,
  approveAgent,
  moderateReview,
  listPendingReviews,
  createCategory,
  createLocation,
  updateCategoryStatus,
  updateLocationStatus,
}
