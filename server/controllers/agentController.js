
const mongoose = require('mongoose')
const Agent = require('../models/Agent')
const Worker = require('../models/Worker')
const { matchArea } = require('../utils/areas')

// Create Agent Profile
const createAgentProfile = async (req, res) => {
  try {
    const { organizationName = '', area, address = '' } = req.body

    if (
      typeof area !== 'string' ||
      !area.trim() ||
      area.trim().length > 120 ||
      typeof organizationName !== 'string' ||
      organizationName.length > 120 ||
      typeof address !== 'string' ||
      address.length > 300
    ) {
      return res.status(400).json({
        success: false,
        message: 'Valid agent area, organization name, and address are required',
      })
    }

    if (req.user.role !== 'AGENT') {
      return res.status(403).json({
        success: false,
        message: 'Only agents can create an agent profile',
      })
    }

    const existingAgent = await Agent.findOne({ user: req.user._id })

    if (existingAgent) {
      return res.status(409).json({
        success: false,
        message: 'Agent profile already exists',
      })
    }

    const agent = await Agent.create({
      user: req.user._id,
      organizationName: organizationName.trim(),
      area: area.trim(),
      address: address.trim(),
    })

    res.status(201).json({
      success: true,
      message: 'Agent profile created. Waiting for admin approval.',
      agent,
    })
  } catch (error) {
    console.error('Agent profile create error:', error.message)
    res.status(500).json({
      success: false,
      message: 'Agent profile create failed',
    })
  }
}

// Get Own Agent Profile
const getMyAgentProfile = async (req, res) => {
  try {
    const agent = await Agent.findOne({ user: req.user._id })
      .populate('user', 'name phone email role')

    if (!agent) {
      return res.status(404).json({
        success: false,
        message: 'Agent profile not found',
      })
    }

    res.status(200).json({
      success: true,
      agent,
    })
  } catch (error) {
    console.error('Agent profile lookup error:', error.message)
    res.status(500).json({
      success: false,
      message: 'Agent profile lookup failed',
    })
  }
}

const approvedAgentFor = (userId) =>
  Agent.findOne({ user: userId, isApproved: true, isActive: true }).select('_id')

const AGENT_WORKER_FIELDS = [
  'displayName',
  'contactPhone',
  'category',
  'profession',
  'skills',
  'expectedWage',
  'workingAreas',
  'address',
  'experienceYears',
  'availability',
  'bio',
  'profileImage',
  'isActive',
]

// Validate + normalize the worker fields an agent may set. Returns
// { updates } or { error } with a client-facing message.
const validateAgentWorkerFields = (body, { requireName }) => {
  const updates = {}
  for (const field of AGENT_WORKER_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field)) updates[field] = body[field]
  }

  if (requireName && (typeof updates.displayName !== 'string' || !updates.displayName.trim())) {
    return { error: 'Worker name is required' }
  }
  if (updates.displayName !== undefined) {
    if (typeof updates.displayName !== 'string' || !updates.displayName.trim() || updates.displayName.trim().length > 100) {
      return { error: 'Worker name is required' }
    }
    updates.displayName = updates.displayName.trim()
  }
  if (updates.contactPhone !== undefined) {
    if (typeof updates.contactPhone !== 'string' || updates.contactPhone.trim().length > 32) {
      return { error: 'Contact phone must be 32 characters or fewer' }
    }
    updates.contactPhone = updates.contactPhone.trim()
  }
  for (const field of ['category', 'profession']) {
    if (updates[field] !== undefined && (typeof updates[field] !== 'string' || !updates[field].trim())) {
      return { error: `${field} is required` }
    }
    if (updates[field]) updates[field] = updates[field].trim()
  }
  for (const field of ['skills', 'workingAreas']) {
    if (updates[field] !== undefined) {
      if (!Array.isArray(updates[field]) || updates[field].length > 30 || updates[field].some((item) => typeof item !== 'string' || item.length > 100)) {
        return { error: `${field} must be an array of strings` }
      }
      updates[field] = updates[field].map((item) => item.trim()).filter(Boolean)
    }
  }
  if (updates.expectedWage !== undefined && (!Number.isFinite(updates.expectedWage) || updates.expectedWage < 0)) {
    return { error: 'Expected wage must be non-negative' }
  }
  if (updates.experienceYears !== undefined && (!Number.isInteger(updates.experienceYears) || updates.experienceYears < 0 || updates.experienceYears > 60)) {
    return { error: 'Experience must be between 0 and 60 years' }
  }
  if (updates.availability !== undefined && !['AVAILABLE', 'BUSY', 'UNAVAILABLE'].includes(updates.availability)) {
    return { error: 'Invalid availability value' }
  }
  if (updates.address !== undefined) {
    if (typeof updates.address !== 'string' || updates.address.length > 300) {
      return { error: 'Address must be 300 characters or fewer' }
    }
    updates.address = updates.address.trim()
  }
  if (updates.bio !== undefined && (typeof updates.bio !== 'string' || updates.bio.length > 600)) {
    return { error: 'Bio must be 600 characters or fewer' }
  }
  if (updates.isActive !== undefined && typeof updates.isActive !== 'boolean') {
    return { error: 'isActive must be a boolean' }
  }
  if (updates.profileImage !== undefined && updates.profileImage !== '') {
    let imageUrl
    try {
      imageUrl = new URL(updates.profileImage)
    } catch {
      return { error: 'Profile image must be an HTTP(S) URL' }
    }
    if (typeof updates.profileImage !== 'string' || updates.profileImage.length > 500 || !['http:', 'https:'].includes(imageUrl.protocol)) {
      return { error: 'Profile image must be an HTTP(S) URL' }
    }
  }
  return { updates }
}

// Same fuzzy canonical-area matching as the worker's own profile save:
// typed address / working areas (Bangla, English or misspelled) resolve to
// the included area list so area search always finds this worker.
const applyCanonicalArea = (updates, existing = {}) => {
  const workingAreas = updates.workingAreas !== undefined ? updates.workingAreas : existing.workingAreas || []
  const address = updates.address !== undefined ? updates.address : existing.address || ''
  if (updates.workingAreas !== undefined) {
    updates.workingAreas = [...new Set(workingAreas.map((item) => {
      const matched = matchArea(item)
      return matched ? matched.bn : item
    }))]
  }
  const areaSource = [address, ...(updates.workingAreas || workingAreas)].filter(Boolean).join(', ')
  if (areaSource) {
    const matched = matchArea(areaSource)
    updates.canonicalArea = matched ? matched.bn : ''
    if (matched && updates.workingAreas && !updates.workingAreas.includes(matched.bn)) {
      updates.workingAreas = [...updates.workingAreas, matched.bn]
    }
  }
  return updates
}

const getAssignedWorkers = async (req, res) => {
  try {
    const agent = await approvedAgentFor(req.user._id)
    if (!agent) return res.status(403).json({ success: false, message: 'Approved active agent profile required' })
    const workers = await Worker.find({ agent: agent._id })
      .select('displayName contactPhone category profession skills expectedWage workingAreas address canonicalArea experienceYears bio availability profileImage isActive isVerified ratingAverage reviewCount user agentConsent')
      .populate('user', 'name phone')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
    return res.status(200).json({ success: true, workers })
  } catch (error) {
    console.error('Assigned workers lookup error:', error.message)
    return res.status(500).json({ success: false, message: 'Assigned workers lookup failed' })
  }
}

// Add a worker who has no phone/smartphone account. The profile belongs to
// this agent: customers book through the agent, who relays everything.
const createAssignedWorker = async (req, res) => {
  if (req.body.consent !== true) {
    return res.status(400).json({ success: false, message: 'Worker consent is required' })
  }
  const { updates, error } = validateAgentWorkerFields(req.body, { requireName: true })
  if (error) return res.status(400).json({ success: false, message: error })
  try {
    const agent = await approvedAgentFor(req.user._id)
    if (!agent) return res.status(403).json({ success: false, message: 'Approved active agent profile required' })
    const worker = await Worker.create({
      agent: agent._id,
      agentConsent: true,
      category: 'General',
      profession: 'Worker',
      expectedWage: 0,
      availability: 'AVAILABLE',
      experienceYears: 0,
      ...applyCanonicalArea(updates),
    })
    return res.status(201).json({ success: true, worker })
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: err.message })
    }
    console.error('Agent worker create error:', err.message)
    return res.status(500).json({ success: false, message: 'Worker profile create failed' })
  }
}

const updateAssignedWorker = async (req, res) => {
  const { workerId } = req.params
  if (!mongoose.Types.ObjectId.isValid(workerId)) {
    return res.status(400).json({ success: false, message: 'Invalid worker ID' })
  }
  const { updates, error } = validateAgentWorkerFields(req.body, { requireName: false })
  if (error) return res.status(400).json({ success: false, message: error })
  if (!Object.keys(updates).length) {
    return res.status(400).json({ success: false, message: 'No worker profile fields supplied' })
  }
  try {
    const agent = await approvedAgentFor(req.user._id)
    if (!agent) return res.status(403).json({ success: false, message: 'Approved active agent profile required' })
    const existing = await Worker.findOne({ _id: workerId, agent: agent._id }).lean()
    if (!existing) return res.status(404).json({ success: false, message: 'Assigned worker not found' })
    const worker = await Worker.findOneAndUpdate(
      { _id: workerId, agent: agent._id },
      { $set: applyCanonicalArea(updates, existing) },
      { new: true, runValidators: true }
    )
    return res.status(200).json({ success: true, worker })
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: err.message })
    }
    console.error('Assigned worker update error:', err.message)
    return res.status(500).json({ success: false, message: 'Assigned worker update failed' })
  }
}

module.exports = {
  createAgentProfile,
  getMyAgentProfile,
  getAssignedWorkers,
  createAssignedWorker,
  updateAssignedWorker,
}
