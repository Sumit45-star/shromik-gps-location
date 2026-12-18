const mongoose = require('mongoose')
const Agent = require('../models/Agent')
const User = require('../models/User')
const Worker = require('../models/Worker')
const Review = require('../models/Review')
const { matchArea, areaSpellings, parseAmount } = require('../utils/areas')
const { normalizeProfession } = require('../utils/catalog')
const { normalizeWorkerOptions } = require('../utils/workerFields')

const publicWorkerFields = 'displayName category profession professions skills expectedWage workingAreas canonicalArea availability profileImage bio experienceYears isVerified ratingAverage reviewCount agent'

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const listWorkers = async (req, res) => {
  const { search, profession, category, location, availability, minWage, maxWage, agentManaged } = req.query
  const latitude = req.query.latitude === undefined ? null : Number(req.query.latitude)
  const longitude = req.query.longitude === undefined ? null : Number(req.query.longitude)
  const hasCoordinates = latitude !== null || longitude !== null
  const page = Number(req.query.page || 1)
  const limit = Number(req.query.limit || 12)
  const sortBy = req.query.sort || 'newest'

  for (const [field, value] of Object.entries({ search, profession, category, location })) {
    if (value !== undefined && (typeof value !== 'string' || value.length > 120)) {
      return res.status(400).json({ success: false, message: `Invalid ${field} filter` })
    }
  }
  if (hasCoordinates && (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)) {
    return res.status(400).json({ success: false, message: 'Invalid location coordinates' })
  }
  if (typeof sortBy !== 'string') {
    return res.status(400).json({ success: false, message: 'Invalid sort option' })
  }
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({ success: false, message: 'Invalid pagination values' })
  }
  if (availability && !['AVAILABLE', 'BUSY', 'UNAVAILABLE'].includes(availability)) {
    return res.status(400).json({ success: false, message: 'Invalid availability filter' })
  }
  if (agentManaged !== undefined && !['true', 'false'].includes(agentManaged)) {
    return res.status(400).json({ success: false, message: 'Invalid agent filter' })
  }
  const wageFilter = {}
  if (minWage !== undefined) wageFilter.$gte = Number(minWage)
  if (maxWage !== undefined) wageFilter.$lte = Number(maxWage)
  // A money amount typed in search (or sent as ?budget=) means
  // "show workers whose wage is within this amount".
  const budgetAmount = req.query.budget !== undefined ? parseAmount(req.query.budget) : null
  if (req.query.budget !== undefined && budgetAmount === null) {
    return res.status(400).json({ success: false, message: 'Invalid budget amount' })
  }
  const searchAmount = typeof search === 'string' ? parseAmount(search) : null
  const amountCap = budgetAmount ?? searchAmount
  if (amountCap !== null && wageFilter.$lte === undefined) wageFilter.$lte = amountCap
  if (
    Object.values(wageFilter).some((amount) => !Number.isFinite(amount) || amount < 0) ||
    (wageFilter.$gte !== undefined && wageFilter.$lte !== undefined && wageFilter.$gte > wageFilter.$lte)
  ) {
    return res.status(400).json({ success: false, message: 'Invalid wage range' })
  }

  const sortOptions = {
    newest: { createdAt: -1 },
    'wage-asc': { expectedWage: 1 },
    'wage-desc': { expectedWage: -1 },
    'rating-desc': { ratingAverage: -1, reviewCount: -1 },
  }
  if (!Object.prototype.hasOwnProperty.call(sortOptions, sortBy)) {
    return res.status(400).json({ success: false, message: 'Invalid sort option' })
  }

  const filter = { isActive: true }
  const andConditions = []
  if (availability) filter.availability = availability
  if (category) {
    // Match the canonical work type plus legacy spellings stored earlier.
    const canonical = normalizeProfession(category)
    const names = canonical ? [canonical, category.trim()] : [category.trim()]
    const pattern = [...new Set(names)].map(escapeRegex).join('|')
    andConditions.push({ $or: [
      { category: { $regex: `^(${pattern})$`, $options: 'i' } },
      { profession: { $regex: `^(${pattern})$`, $options: 'i' } },
      { professions: { $elemMatch: { $regex: `^(${pattern})$`, $options: 'i' } } },
    ] })
  }
  if (agentManaged === 'true') filter.agent = { $ne: null }
  if (agentManaged === 'false') filter.agent = null
  if (Object.keys(wageFilter).length) filter.expectedWage = wageFilter

  // Area search: fuzzy-match the typed name (Bangla, English or misspelled)
  // to the included area list, then match every spelling of that area plus
  // the canonical area stored on the worker.
  if (location && location.trim()) {
    // One area or several comma-separated canonical areas.
    const requested = location.split(',').map((item) => item.trim()).filter(Boolean)
    const matchedAreas = requested.map((item) => matchArea(item)).filter(Boolean)
    const spellings = matchedAreas.length
      ? matchedAreas.flatMap((matched) => areaSpellings(matched))
      : requested
    const pattern = [...new Set(spellings)].map(escapeRegex).join('|')
    andConditions.push({
      $or: [
        { workingAreas: { $elemMatch: { $regex: pattern, $options: 'i' } } },
        ...(matchedAreas.length ? [{ canonicalArea: { $in: matchedAreas.map((matched) => matched.bn) } }] : []),
      ],
    })
  }

  const terms = [search, profession]
    .filter((term) => typeof term === 'string' && term.trim())
    .filter((term) => parseAmount(term) === null)
  if (terms.length) {
    const spellings = terms.flatMap((term) => {
      const matched = matchArea(term)
      return matched ? areaSpellings(matched) : [term.trim()]
    })
    const pattern = [...new Set(spellings)].map(escapeRegex).join('|')
    const searchArea = terms.map((term) => matchArea(term)).find(Boolean)
    andConditions.push({
      $or: [
        { displayName: { $regex: pattern, $options: 'i' } },
        { category: { $regex: pattern, $options: 'i' } },
        { profession: { $regex: pattern, $options: 'i' } },
        { professions: { $regex: pattern, $options: 'i' } },
        { skills: { $regex: pattern, $options: 'i' } },
        { workingAreas: { $elemMatch: { $regex: pattern, $options: 'i' } } },
        ...(searchArea ? [{ canonicalArea: searchArea.bn }] : []),
      ],
    })
  }
  if (andConditions.length) filter.$and = andConditions

  try {
    const pipeline = []
    if (hasCoordinates) {
      // $geoNear needs the 2dsphere index; wait for it on a fresh database.
      await Worker.init()
      pipeline.push({
        $geoNear: {
          near: { type: 'Point', coordinates: [longitude, latitude] },
          key: 'locationPoint',
          distanceField: 'distanceMeters',
          spherical: true,
          query: { isActive: true, locationSharingEnabled: { $ne: false } },
        },
      })
      pipeline.push({ $match: Object.fromEntries(Object.entries(filter).filter(([key]) => key !== 'isActive')) })
    } else {
      pipeline.push({ $match: filter })
    }
    pipeline.push(
      {
        $lookup: {
          from: User.collection.name,
          localField: 'user',
          foreignField: '_id',
          as: 'user',
        },
      },
      // Account-less (agent-managed) workers have no user document; keep
      // them, but still hide registered workers whose account is inactive.
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      { $match: { $or: [{ 'user.isActive': true }, { user: { $exists: false } }] } },
      {
        $facet: {
          workers: [
            { $sort: hasCoordinates ? { distanceMeters: 1 } : sortOptions[sortBy] },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                category: 1,
                profession: 1,
                professions: 1,
                skills: 1,
                expectedWage: 1,
                workingAreas: 1,
                canonicalArea: 1,
                distanceMeters: 1,
                availability: 1,
                profileImage: 1,
                bio: 1,
                experienceYears: 1,
                isVerified: 1,
                ratingAverage: 1,
                reviewCount: 1,
                name: { $ifNull: ['$user.name', '$displayName'] },
                hasAccount: { $cond: [{ $ifNull: ['$user._id', false] }, true, false] },
                isAgentManaged: { $ne: ['$agent', null] },
              },
            },
          ],
          total: [{ $count: 'count' }],
        },
      },
    )
    const [result] = await Worker.aggregate(pipeline)
    const workers = result?.workers || []
    const total = result?.total?.[0]?.count || 0
    return res.status(200).json({
      success: true,
      workers: workers.map((worker) => ({
        ...worker,
        id: worker._id,
        ...(Number.isFinite(worker.distanceMeters)
          ? { distanceKm: Math.round((worker.distanceMeters / 1000) * 10) / 10 }
          : {}),
      })),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('Worker search error:', error.message)
    return res.status(500).json({ success: false, message: 'Worker search failed' })
  }
}

const getWorker = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid worker ID' })
  }
  try {
    const worker = await Worker.findOne({ _id: req.params.id, isActive: true })
      .select(publicWorkerFields + ' user')
      .lean()
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' })
    let user = null
    if (worker.user) {
      user = await User.findOne({ _id: worker.user, isActive: true }).select('name').lean()
      if (!user) return res.status(404).json({ success: false, message: 'Worker not found' })
    }
    return res.status(200).json({
      success: true,
      worker: {
        _id: worker._id,
        id: worker._id,
        name: user ? user.name : worker.displayName,
        hasAccount: Boolean(worker.user),
        category: worker.category,
        profession: worker.profession,
        professions: worker.professions?.length ? worker.professions : [worker.profession].filter(Boolean),
        skills: worker.skills,
        expectedWage: worker.expectedWage,
        workingAreas: worker.workingAreas,
        canonicalArea: worker.canonicalArea || '',
        availability: worker.availability,
        profileImage: worker.profileImage,
        bio: worker.bio,
        experienceYears: worker.experienceYears,
        isVerified: worker.isVerified,
        ratingAverage: worker.ratingAverage,
        reviewCount: worker.reviewCount,
        isAgentManaged: Boolean(worker.agent),
      },
    })
  } catch (error) {
    console.error('Worker profile lookup error:', error.message)
    return res.status(500).json({ success: false, message: 'Worker profile lookup failed' })
  }
}

const getMyProfile = async (req, res) => {
  try {
    const worker = await Worker.findOneAndUpdate(
      { user: req.user._id },
      { $setOnInsert: { user: req.user._id } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean()
    return res.status(200).json({ success: true, worker })
  } catch (error) {
    console.error('Worker profile lookup error:', error.message)
    return res.status(500).json({ success: false, message: 'Worker profile lookup failed' })
  }
}

const saveMyProfile = async (req, res) => {
  const allowedFields = [
    'category',
    'profession',
    'professions',
    'skills',
    'expectedWage',
    'workingAreas',
    'address',
    'locationPoint',
    'locationSharingEnabled',
    'availability',
    'profileImage',
    'bio',
    'experienceYears',
  ]
  const updates = {}
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) updates[field] = req.body[field]
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ success: false, message: 'No worker profile fields supplied' })
  }
  if (updates.skills !== undefined && (!Array.isArray(updates.skills) || updates.skills.length > 30 || updates.skills.some((item) => typeof item !== 'string' || item.length > 100))) {
    return res.status(400).json({ success: false, message: 'Skills must be an array of up to 30 strings' })
  }
  if (updates.workingAreas !== undefined && (!Array.isArray(updates.workingAreas) || updates.workingAreas.length > 30 || updates.workingAreas.some((item) => typeof item !== 'string' || item.length > 100))) {
    return res.status(400).json({ success: false, message: 'Working areas must be an array of up to 30 strings' })
  }
  if (updates.locationPoint !== undefined) {
    const point = updates.locationPoint
    if (point === null || point === '') {
      updates.locationPoint = undefined
    } else if (!point || point.type !== 'Point' || !Array.isArray(point.coordinates) || point.coordinates.length !== 2 || point.coordinates.some((value) => typeof value !== 'number' || !Number.isFinite(value)) || Math.abs(point.coordinates[0]) > 180 || Math.abs(point.coordinates[1]) > 90) {
      return res.status(400).json({ success: false, message: 'Location must contain valid GeoJSON coordinates [longitude, latitude]' })
    }
  }
  if (updates.expectedWage !== undefined && (!Number.isFinite(updates.expectedWage) || updates.expectedWage < 0)) {
    return res.status(400).json({ success: false, message: 'Expected wage must be a non-negative number' })
  }
  if (updates.availability !== undefined && !['AVAILABLE', 'BUSY', 'UNAVAILABLE'].includes(updates.availability)) {
    return res.status(400).json({ success: false, message: 'Invalid availability value' })
  }
  if (updates.profileImage !== undefined) {
    const image = updates.profileImage
    const isDataImage = typeof image === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)
    let imageUrl = null
    if (typeof image === 'string' && !isDataImage) {
      try { imageUrl = new URL(image) } catch { /* invalid URL */ }
    }
    const isWebUrl = imageUrl && ['http:', 'https:'].includes(imageUrl.protocol)
    if (typeof image !== 'string' || image.length > 700000 || (image !== '' && !isDataImage && !isWebUrl)) {
      return res.status(400).json({ success: false, message: 'Profile image must be a valid image upload or HTTP(S) URL' })
    }
  }
  if (updates.address !== undefined && (typeof updates.address !== 'string' || updates.address.length > 300)) {
    return res.status(400).json({ success: false, message: 'Address must be 300 characters or fewer' })
  }
  if (updates.locationSharingEnabled !== undefined && typeof updates.locationSharingEnabled !== 'boolean') {
    return res.status(400).json({ success: false, message: 'locationSharingEnabled must be true or false' })
  }
  if (updates.bio !== undefined && (typeof updates.bio !== 'string' || updates.bio.length > 600)) {
    return res.status(400).json({ success: false, message: 'Bio must be 600 characters or fewer' })
  }
  if (updates.experienceYears !== undefined && (!Number.isInteger(updates.experienceYears) || updates.experienceYears < 0 || updates.experienceYears > 60)) {
    return res.status(400).json({ success: false, message: 'Experience must be between 0 and 60 years' })
  }

  for (const field of ['category', 'profession']) {
    if (updates[field] !== undefined && (typeof updates[field] !== 'string' || !updates[field].trim())) {
      return res.status(400).json({ success: false, message: `${field} is required` })
    }
    if (updates[field]) updates[field] = updates[field].trim()
  }
  for (const field of ['skills', 'workingAreas']) {
    if (updates[field]) updates[field] = updates[field].map((item) => item.trim()).filter(Boolean)
  }
  if (updates.address !== undefined) updates.address = updates.address.trim()

  // Work type, professions/services, skills and working areas come only
  // from the canonical lists; the free-text address is kept private and is
  // never used for search matching.
  const optionsError = normalizeWorkerOptions(updates)
  if (optionsError) return res.status(400).json({ success: false, message: optionsError })

  // GPS consent: coordinates are only stored while sharing is enabled.
  const clearingLocation = Object.prototype.hasOwnProperty.call(req.body, 'locationPoint') &&
    (req.body.locationPoint === null || req.body.locationPoint === '')
  if (updates.locationSharingEnabled === false || clearingLocation) {
    updates.locationSharingEnabled = false
    updates.locationUpdatedAt = null
    delete updates.locationPoint
  } else if (updates.locationPoint) {
    updates.locationSharingEnabled = true
    updates.locationUpdatedAt = new Date()
  }

  try {
    const unsetFields = {}
    if (updates.locationSharingEnabled === false) {
      unsetFields.locationPoint = 1
      delete updates.locationPoint
    }
    const updateDocument = { $set: updates, $setOnInsert: { user: req.user._id } }
    if (Object.keys(unsetFields).length) updateDocument.$unset = unsetFields
    const worker = await Worker.findOneAndUpdate(
      { user: req.user._id },
      updateDocument,
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    )
    return res.status(200).json({ success: true, worker })
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message })
    }
    console.error('Worker profile update error:', error.message)
    return res.status(500).json({ success: false, message: 'Worker profile update failed' })
  }
}

const getWorkerReviews = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid worker ID' })
  }
  try {
    const worker = await Worker.findOne({ _id: req.params.id, isActive: true }).select('user').lean()
    if (!worker || (worker.user && !(await User.exists({ _id: worker.user, isActive: true })))) {
      return res.status(404).json({ success: false, message: 'Worker not found' })
    }
    const reviews = await Review.find({ worker: req.params.id, status: 'APPROVED' })
      .select('rating comment createdAt customer')
      .populate('customer', 'name')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
    return res.status(200).json({ success: true, reviews })
  } catch (error) {
    console.error('Worker reviews lookup error:', error.message)
    return res.status(500).json({ success: false, message: 'Worker reviews lookup failed' })
  }
}

const assignMyAgent = async (req, res) => {
  const { agentId, consent } = req.body
  if (consent !== true || !mongoose.Types.ObjectId.isValid(agentId)) {
    return res.status(400).json({ success: false, message: 'A valid agent and explicit worker consent are required' })
  }
  try {
    const [agent, worker] = await Promise.all([
      Agent.findOne({ _id: agentId, isActive: true, isApproved: true })
        .populate({ path: 'user', match: { isActive: true }, select: '_id' }),
      Worker.findOne({ user: req.user._id }).select('_id'),
    ])
    if (!worker) return res.status(404).json({ success: false, message: 'Create a worker profile before assigning an agent' })
    if (!agent || !agent.user) return res.status(404).json({ success: false, message: 'Approved agent not found' })
    const updated = await Worker.findByIdAndUpdate(worker._id, { $set: { agent: agent._id } }, { new: true })
    return res.status(200).json({ success: true, worker: updated })
  } catch (error) {
    console.error('Worker agent assignment error:', error.message)
    return res.status(500).json({ success: false, message: 'Agent assignment failed' })
  }
}

const removeMyAgent = async (req, res) => {
  try {
    const worker = await Worker.findOneAndUpdate(
      { user: req.user._id },
      { $set: { agent: null } },
      { new: true }
    )
    if (!worker) return res.status(404).json({ success: false, message: 'Worker profile not found' })
    return res.status(200).json({ success: true, worker })
  } catch (error) {
    console.error('Worker agent removal error:', error.message)
    return res.status(500).json({ success: false, message: 'Agent assignment removal failed' })
  }
}

module.exports = {
  listWorkers,
  getWorker,
  getMyProfile,
  saveMyProfile,
  getWorkerReviews,
  assignMyAgent,
  removeMyAgent,
}
