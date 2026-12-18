// Baseline security headers + NoSQL-injection guard, no extra dependency.

const securityHeaders = (req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff')
  res.set('X-Frame-Options', 'DENY')
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  // GPS is a core feature, so geolocation stays allowed for this origin.
  res.set('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(), payment=()')
  if (process.env.NODE_ENV === 'production') {
    res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }
  next()
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

// Reject MongoDB operator / dotted-path keys anywhere in the payload, e.g.
// { "phone": { "$gt": "" } }, { "a.b": 1 } or ?search[$gt]=x (which the
// simple query parser leaves as a literal key). Legitimate Shromik payloads
// never use such keys; values (emails, data URLs) are untouched.
const hasForbiddenKey = (value, depth = 0) => {
  if (depth > 10) return true
  if (Array.isArray(value)) return value.some((item) => hasForbiddenKey(item, depth + 1))
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([key, nested]) =>
      key.includes('$') ||
      key.includes('.') ||
      FORBIDDEN_KEYS.has(key) ||
      hasForbiddenKey(nested, depth + 1))
  }
  return false
}

const noSqlGuard = (req, res, next) => {
  if (hasForbiddenKey(req.body) || hasForbiddenKey(req.query)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid request payload',
    })
  }
  return next()
}

module.exports = { securityHeaders, noSqlGuard, hasForbiddenKey }
