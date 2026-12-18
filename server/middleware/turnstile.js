// Optional Cloudflare Turnstile captcha for register/login.
// OFF by default: without TURNSTILE_SECRET_KEY this is a no-op and local /
// demo use is unchanged. Set TURNSTILE_SECRET_KEY on the server and
// VITE_TURNSTILE_SITE_KEY on the client to enable it.
const verifyTurnstile = async (req, res, next) => {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return next()

  const token = req.body?.turnstileToken || req.body?.['cf-turnstile-response']
  if (!token || typeof token !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Captcha verification is required',
    })
  }

  try {
    const form = new URLSearchParams({ secret, response: token })
    if (req.ip) form.set('remoteip', req.ip)
    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      { method: 'POST', body: form },
    )
    const result = await response.json().catch(() => null)
    if (!result?.success) {
      return res.status(400).json({
        success: false,
        message: 'Captcha verification failed',
      })
    }
    return next()
  } catch (error) {
    console.error('Turnstile verification error:', error.message)
    return res.status(503).json({
      success: false,
      message: 'Captcha verification unavailable',
    })
  }
}

module.exports = verifyTurnstile
