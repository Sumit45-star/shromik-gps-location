const express = require('express')
const { protect, authorize } = require('../middleware/authMiddleware')
const { createReview } = require('../controllers/reviewController')

const router = express.Router()

router.post('/', protect, authorize('CUSTOMER'), createReview)

module.exports = router
