
const User = require('../models/User.js')
const Agent = require('../models/Agent')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { normalizeBdPhone } = require('../utils/phone')
const { canonicalAreaName } = require('../utils/areas')

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
})

const register = async (req, res) => {
  try {
    const { name, email, phone, password, role, area, organizationName, address } = req.body

    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 100 ||
      typeof phone !== 'string' ||
      !phone.trim() ||
      phone.trim().length > 32 ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Name, phone and password are required',
      })
    }

    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least 8 characters and no more than 72 UTF-8 bytes',
      })
    }

    const allowedRoles = ['CUSTOMER', 'WORKER', 'AGENT']
    const selectedRole = role || 'CUSTOMER'

    if (typeof selectedRole !== 'string' || !allowedRoles.includes(selectedRole)) {
      return res.status(403).json({
        success: false,
        message: 'This role cannot register publicly',
      })
    }

    // Agents register with the area they cover; an admin must approve the
    // agent profile before they can add or manage workers.
    let agentProfile = null
    if (selectedRole === 'AGENT') {
      if (typeof area !== 'string' || !canonicalAreaName(area)) {
        return res.status(400).json({
          success: false,
          message: 'Agent area is required',
        })
      }
      if (
        (organizationName !== undefined &&
          (typeof organizationName !== 'string' || organizationName.length > 120)) ||
        (address !== undefined && (typeof address !== 'string' || address.length > 300))
      ) {
        return res.status(400).json({
          success: false,
          message: 'Valid agent organization name and address are required',
        })
      }
      agentProfile = {
        area: canonicalAreaName(area),
        organizationName: (organizationName || '').trim(),
        address: (address || '').trim(),
      }
    }

    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''
    const normalizedPhone = normalizeBdPhone(phone)
    if (!normalizedPhone) {
      return res.status(400).json({ success: false, message: 'Enter a valid 11-digit Bangladesh mobile number' })
    }
    if (
      normalizedEmail.length > 254 ||
      (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
    ) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address' })
    }

    const existingUser = await User.findOne({
      $or: [
        { phone: normalizedPhone },
        ...(normalizedEmail ? [{ email: normalizedEmail }] : []),
      ],
    })

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Phone or email already registered',
      })
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail || undefined,
      phone: normalizedPhone,
      password: hashedPassword,
      role: selectedRole,
    })

    let createdAgent = null
    if (agentProfile) {
      try {
        createdAgent = await Agent.create({
          user: user._id,
          ...agentProfile,
          isApproved: false,
        })
      } catch (agentError) {
        // Do not leave an agent account without its agent profile.
        await User.findByIdAndDelete(user._id).catch(() => {})
        throw agentError
      }
    }

    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      user: publicUser(user),
      ...(createdAgent
        ? {
            agent: {
              id: createdAgent._id,
              area: createdAgent.area,
              organizationName: createdAgent.organizationName,
              isApproved: createdAgent.isApproved,
            },
          }
        : {}),
    })
  } catch (error) {
    console.error('Registration error:', error.message)

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Phone or email already registered',
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Registration failed',
    })
  }
}

const login = async (req, res) => {
  try {
    const { phone, password } = req.body

    if (
      typeof phone !== 'string' ||
      typeof password !== 'string' ||
      !phone ||
      phone.trim().length > 32 ||
      !password ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.status(400).json({
        success: false,
        message: 'Phone and password are required',
      })
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Server authentication configuration error',
      })
    }

    // Accept the +880 form and normalize to the stored local form; fall
    // back to the raw value so accounts created before validation existed
    // can still log in with exactly what they registered with.
    const normalizedPhone = normalizeBdPhone(phone)
    const user = await User.findOne({ phone: normalizedPhone || phone.trim() }).select('+password')

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'Invalid phone or password',
      })
    }

    const isMatch = await bcrypt.compare(password, user.password)

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid phone or password',
      })
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' })

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: publicUser(user),
    })
  } catch (error) {
    console.error('Login error:', error.message)

    return res.status(500).json({
      success: false,
      message: 'Login failed',
    })
  }
}

const updateProfile = async (req, res) => {
  const allowedFields = ['name', 'email', 'phone']
  const updates = {}
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) updates[field] = req.body[field]
  }

  if (!Object.keys(updates).length) {
    return res.status(400).json({ success: false, message: 'No profile fields supplied' })
  }
  if (updates.name !== undefined && (typeof updates.name !== 'string' || !updates.name.trim())) {
    return res.status(400).json({ success: false, message: 'Name is required' })
  }
  if (updates.phone !== undefined && (typeof updates.phone !== 'string' || !updates.phone.trim())) {
    return res.status(400).json({ success: false, message: 'Phone is required' })
  }
  if (updates.email !== undefined && typeof updates.email !== 'string') {
    return res.status(400).json({ success: false, message: 'Email must be a string' })
  }
  if (updates.email !== undefined) {
    updates.email = updates.email.trim().toLowerCase()
    if (
      updates.email.length > 254 ||
      (updates.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email))
    ) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address' })
    }
  }
  if (updates.phone !== undefined) {
    const normalizedPhone = normalizeBdPhone(updates.phone)
    if (!normalizedPhone) {
      return res.status(400).json({ success: false, message: 'Enter a valid 11-digit Bangladesh mobile number' })
    }
    updates.phone = normalizedPhone
  }

  if (updates.name) updates.name = updates.name.trim()

  const updateQuery = { $set: updates }
  if (updates.email === '') {
    delete updateQuery.$set.email
    updateQuery.$unset = { email: 1 }
  }

  try {
    const user = await User.findByIdAndUpdate(req.user._id, updateQuery, {
      new: true,
      runValidators: true,
    })
    return res.status(200).json({ success: true, user: publicUser(user) })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Phone or email already registered' })
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message })
    }
    console.error('Profile update error:', error.message)
    return res.status(500).json({ success: false, message: 'Profile update failed' })
  }
}

const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body
  if (
    typeof currentPassword !== 'string' ||
    Buffer.byteLength(currentPassword || '', 'utf8') > 72 ||
    typeof newPassword !== 'string' ||
    newPassword.length < 8 ||
    Buffer.byteLength(newPassword, 'utf8') > 72
  ) {
    return res.status(400).json({
      success: false,
      message: 'Current password and a new password of at least 8 characters (up to 72 UTF-8 bytes) are required',
    })
  }

  try {
    const user = await User.findById(req.user._id).select('+password')
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' })
    }
    user.password = await bcrypt.hash(newPassword, 12)
    await user.save()
    return res.status(200).json({ success: true, message: 'Password changed successfully' })
  } catch (error) {
    console.error('Password change error:', error.message)
    return res.status(500).json({ success: false, message: 'Password change failed' })
  }
}

module.exports = {
  register,
  login,
  updateProfile,
  changePassword,
}
