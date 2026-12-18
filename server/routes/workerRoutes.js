const express = require('express')
const {
  listWorkers,
  getWorker,
  getMyProfile,
  saveMyProfile,
  getWorkerReviews,
  assignMyAgent,
  removeMyAgent,
} = require('../controllers/workerController')
const { protect, authorize } = require('../middleware/authMiddleware')
const { geocode } = require('../controllers/locationController')

const router = express.Router()

router.get('/', listWorkers)
router.get('/geocode', geocode)
router.get('/me/profile', protect, authorize('WORKER'), getMyProfile)
router.put('/me/profile', protect, authorize('WORKER'), saveMyProfile)
router.post('/me/agent', protect, authorize('WORKER'), assignMyAgent)
router.delete('/me/agent', protect, authorize('WORKER'), removeMyAgent)
router.get('/:id/reviews', getWorkerReviews)
router.get('/:id', getWorker)

module.exports = router
