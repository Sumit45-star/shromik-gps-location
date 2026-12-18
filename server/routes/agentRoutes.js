
const express = require('express')
const router = express.Router()

const {
  createAgentProfile,
  getMyAgentProfile,
  getAssignedWorkers,
  createAssignedWorker,
  updateAssignedWorker,
} = require('../controllers/agentController')

const {
  protect,
  authorize,
} = require('../middleware/authMiddleware')

// Create Agent Profile
router.post(
  '/profile',
  protect,
  authorize('AGENT'),
  createAgentProfile
)

// Get Own Agent Profile
router.get(
  '/profile',
  protect,
  authorize('AGENT'),
  getMyAgentProfile
)

router.get('/workers', protect, authorize('AGENT'), getAssignedWorkers)
router.post('/workers', protect, authorize('AGENT'), createAssignedWorker)
router.patch('/workers/:workerId', protect, authorize('AGENT'), updateAssignedWorker)

module.exports = router
