// Create (or update) the first ADMIN account from environment variables.
// Public registration can never create an admin; run this once instead:
//
//   PowerShell (from the server folder, with server/.env already filled):
//     $env:ADMIN_NAME="Your Name"
//     $env:ADMIN_PHONE="01XXXXXXXXX"
//     $env:ADMIN_EMAIL="you@example.com"   # optional
//     $env:ADMIN_PASSWORD="a-long-strong-password"
//     npm run create-admin
//
// The password is only read from the environment, hashed with bcrypt and
// never printed. If a user with ADMIN_PHONE already exists, that account
// is promoted to ADMIN and its name/email/password are updated.
require('dotenv').config()
const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')
const connectDB = require('../config/db')
const User = require('../models/User')
const { normalizeBdPhone } = require('../utils/phone')

const main = async () => {
  const name = (process.env.ADMIN_NAME || '').trim()
  const phone = normalizeBdPhone(process.env.ADMIN_PHONE || '')
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD || ''

  if (!name || name.length > 100) throw new Error('ADMIN_NAME is required (100 characters or fewer)')
  if (!phone) throw new Error('ADMIN_PHONE must be a valid 11-digit Bangladesh mobile number (01XXXXXXXXX)')
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw new Error('ADMIN_EMAIL must be a valid email address')
  }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('ADMIN_PASSWORD must contain at least 8 characters and no more than 72 UTF-8 bytes')
  }

  await connectDB()
  const hashedPassword = await bcrypt.hash(password, 12)
  const existing = await User.findOne({ phone })
  if (existing) {
    existing.name = name
    if (email) existing.email = email
    existing.password = hashedPassword
    existing.role = 'ADMIN'
    existing.isActive = true
    existing.isVerified = true
    await existing.save()
    console.log(`Existing account ${phone} promoted to ADMIN. Log in with that phone number.`)
  } else {
    await User.create({
      name,
      phone,
      email: email || undefined,
      password: hashedPassword,
      role: 'ADMIN',
      isActive: true,
      isVerified: true,
    })
    console.log(`Admin account created for ${phone}. Log in with that phone number.`)
  }
}

main()
  .catch((error) => {
    console.error('Create admin failed:', error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {})
  })
