const express = require('express')
const { protect, authorize } = require('../middleware/authMiddleware')
const {
  getConversations,
  getUnreadCount,
  getMessages,
  postMessage,
  postRead,
} = require('../controllers/chatController')

const router = express.Router()

// Chat is private between the booking participants; admins are deliberately
// not authorized here.
router.use(protect)
router.use(authorize('CUSTOMER', 'WORKER', 'AGENT'))
router.get('/conversations', getConversations)
router.get('/unread-count', getUnreadCount)
router.get('/conversations/:bookingId/messages', getMessages)
router.post('/conversations/:bookingId/messages', postMessage)
router.post('/conversations/:bookingId/read', postRead)

module.exports = router
