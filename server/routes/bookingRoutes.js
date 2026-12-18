const express = require('express')
const { protect, authorize } = require('../middleware/authMiddleware')
const {
  createBooking,
  getMyBookings,
  getBooking,
  updateBookingStatus,
} = require('../controllers/bookingController')

const router = express.Router()

router.use(protect)
router.post('/', authorize('CUSTOMER'), createBooking)
router.get('/mine', authorize('CUSTOMER', 'WORKER', 'AGENT'), getMyBookings)
router.get('/:id', authorize('CUSTOMER', 'WORKER', 'AGENT'), getBooking)
router.patch('/:id/status', authorize('CUSTOMER', 'WORKER', 'AGENT'), updateBookingStatus)

module.exports = router
