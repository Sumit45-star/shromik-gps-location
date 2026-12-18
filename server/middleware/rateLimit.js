// Simple in-memory rate limiting for the auth endpoints (register/login).
// Two generous limits so normal users - including many people behind one
// shared campus/office IP - are unaffected, while password guessing and
// registration spam are slowed down:
//   - per IP + phone number: 20 attempts per 15 minutes
//   - per IP overall:        300 attempts per 15 minutes
// Limitation: counters live in this process's memory, so with multiple
// server instances each instance counts separately. Move to a shared
// store (e.g. Redis) before scaling beyond one instance.
const WINDOW_MS = 15 * 60 * 1000
const MAX_PER_PHONE = 20
const MAX_PER_IP = 300
const attempts = new Map()

const prune = (now) => {
  if (attempts.size <= 10000) return
  for (const [key, entry] of attempts) {
    if (entry.resetAt <= now) attempts.delete(key)
  }
  while (attempts.size > 10000) attempts.delete(attempts.keys().next().value)
}

const hit = (key, limit, now) => {
  const current = attempts.get(key)
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS })
    return null
  }
  if (current.count >= limit) return current
  current.count += 1
  return null
}

const rateLimit = (req, res, next) => {
  const now = Date.now()
  prune(now)
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : ''
  const limited =
    (phone && hit(`phone:${req.ip}:${phone}`, MAX_PER_PHONE, now)) ||
    hit(`ip:${req.ip}`, MAX_PER_IP, now)
  if (limited) {
    res.set('Retry-After', String(Math.ceil((limited.resetAt - now) / 1000)))
    return res.status(429).json({
      success: false,
      message: 'Too many authentication attempts. Try again later.',
    })
  }
  return next()
}

module.exports = rateLimit
