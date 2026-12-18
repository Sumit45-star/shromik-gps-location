
const express = require('express')
const router = express.Router()

const {
  register,
  login,
  updateProfile,
  changePassword,
} = require('../controllers/authController')

const { protect } = require('../middleware/authMiddleware')
const rateLimit = require('../middleware/rateLimit')
const verifyTurnstile = require('../middleware/turnstile')

router.post('/register', rateLimit, verifyTurnstile, register)

router.post('/login', rateLimit, verifyTurnstile, login)

// Protected User Profile
router.get('/me', protect, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'User profile fetched successfully',
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role,
    },
  })
})

router.patch('/profile', protect, updateProfile)
router.patch('/password', protect, changePassword)
router.post('/logout', protect, (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out. Discard the access token on this device.',
  })
})

module.exports = router
