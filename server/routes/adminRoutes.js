const express = require('express')
const { protect, authorize } = require('../middleware/authMiddleware')
const {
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
} = require('../controllers/adminController')

const router = express.Router()
router.use(protect, authorize('ADMIN'))

router.get('/stats', getStats)
router.get('/users', listUsers)
router.patch('/users/:id/status', updateUserStatus)
router.get('/agents', listAgents)
router.patch('/agents/:id/approval', approveAgent)
router.get('/workers', listWorkers)
router.patch('/workers/:id/verification', updateWorkerVerification)
router.patch('/workers/:id/status', updateWorkerStatus)
router.get('/bookings', listBookings)
router.get('/reviews/pending', listPendingReviews)
router.patch('/reviews/:id/moderation', moderateReview)
router.post('/categories', createCategory)
router.patch('/categories/:id/status', updateCategoryStatus)
router.post('/locations', createLocation)
router.patch('/locations/:id/status', updateLocationStatus)

module.exports = router
