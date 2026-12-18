const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const app = require('../server')

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (server) await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  })
})

const request = (path, options) => fetch(`${baseUrl}${path}`, options)

test('public registration rejects privileged roles before database access', async () => {
  const response = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Admin',
      phone: '01700000000',
      password: 'strong-password',
      role: 'ADMIN',
    }),
  })
  assert.equal(response.status, 403)
  assert.equal((await response.json()).success, false)
})

test('registration validates required fields and password length', async () => {
  const response = await request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', phone: '01700000000', password: 'short' }),
  })
  assert.equal(response.status, 400)
})

test('protected endpoints reject missing bearer tokens', async () => {
  const response = await request('/api/auth/me')
  assert.equal(response.status, 401)
  assert.equal((await response.json()).success, false)
})

test('worker search validates pagination and sort without database access', async () => {
  const invalidLimit = await request('/api/workers?limit=101')
  assert.equal(invalidLimit.status, 400)
  const invalidSort = await request('/api/workers?sort=private-field')
  assert.equal(invalidSort.status, 400)
})

test('public worker and review lookups reject malformed identifiers', async () => {
  const worker = await request('/api/workers/not-an-id')
  assert.equal(worker.status, 400)
  const reviews = await request('/api/workers/not-an-id/reviews')
  assert.equal(reviews.status, 400)
})

test('request payloads must be JSON objects', async () => {
  const response = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(['not', 'an', 'object']),
  })
  assert.equal(response.status, 400)
})

test('location geocoding validates empty queries without contacting the provider', async () => {
  const response = await request('/api/workers/geocode')
  assert.equal(response.status, 400)
  assert.equal((await response.json()).success, false)
})

test('requests with no body are accepted as an empty JSON object', async () => {
  // Logout is sent with no body; it must reach auth (401 without a token),
  // not fail body validation with 'Request body must be a JSON object'.
  const response = await request('/api/auth/logout', { method: 'POST' })
  const body = await response.json()
  assert.notEqual(body.message, 'Request body must be a JSON object')
})
