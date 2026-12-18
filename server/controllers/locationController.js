const cache = new Map()
const CACHE_TTL = 24 * 60 * 60 * 1000
let lastRequestAt = 0
let requestQueue = Promise.resolve()

const waitForProviderSlot = async () => {
  const previous = requestQueue
  let release
  requestQueue = new Promise((resolve) => { release = resolve })
  await previous
  const wait = Math.max(0, 1100 - (Date.now() - lastRequestAt))
  if (wait) await new Promise((resolve) => setTimeout(resolve, wait))
  lastRequestAt = Date.now()
  release()
}

const geocode = async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  if (query.length < 2 || query.length > 120) {
    return res.status(400).json({ success: false, message: 'Enter a location between 2 and 120 characters.' })
  }

  const key = query.toLocaleLowerCase()
  const cached = cache.get(key)
  if (cached && Date.now() - cached.createdAt < CACHE_TTL) {
    return res.status(200).json({ success: true, location: cached.value, cached: true })
  }

  try {
    // Serialize provider requests to respect its one-request-per-second policy.
    await waitForProviderSlot()

    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.searchParams.set('q', `${query}, Chattogram, Bangladesh`)
    url.searchParams.set('format', 'jsonv2')
    url.searchParams.set('limit', '1')
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ShromikWorkerPlatform/1.0 (location search)' },
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error(`Geocoding provider returned ${response.status}`)
    const results = await response.json()
    if (!Array.isArray(results) || !results.length) {
      return res.status(404).json({ success: false, message: 'Location not found. Try a nearby area name.' })
    }
    const result = {
      label: results[0].display_name,
      latitude: Number(results[0].lat),
      longitude: Number(results[0].lon),
    }
    if (!Number.isFinite(result.latitude) || !Number.isFinite(result.longitude)) {
      throw new Error('Geocoding provider returned invalid coordinates')
    }
    if (cache.size >= 5000) cache.delete(cache.keys().next().value)
    cache.set(key, { value: result, createdAt: Date.now() })
    return res.status(200).json({ success: true, location: result })
  } catch (error) {
    console.error('Location geocoding error:', error.message)
    return res.status(503).json({ success: false, message: 'Location lookup is temporarily unavailable. You can still search by area name.' })
  }
}

module.exports = { geocode }
