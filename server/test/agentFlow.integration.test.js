// End-to-end agent stakeholder flow against a real MongoDB.
// Skipped unless SHROMIK_TEST_MONGO_URI points at a throwaway database, e.g.
//   SHROMIK_TEST_MONGO_URI=mongodb://127.0.0.1:27017/shromik_test npm test
// The database is dropped before the run, so never point it at real data.
const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')

const MONGO_URI = process.env.SHROMIK_TEST_MONGO_URI
const skip = MONGO_URI ? false : 'SHROMIK_TEST_MONGO_URI not set'

let server
let baseUrl
let adminToken
let agentToken
let customerToken
let agentProfileId
let offlineWorkerId

const request = async (path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: response.status, body: await response.json() }
}

const registerAndLogin = async (fields) => {
  const registered = await request('/api/auth/register', { method: 'POST', body: fields })
  assert.equal(registered.status, 201, JSON.stringify(registered.body))
  const loggedIn = await request('/api/auth/login', {
    method: 'POST',
    body: { phone: fields.phone, password: fields.password },
  })
  assert.equal(loggedIn.status, 200, JSON.stringify(loggedIn.body))
  return { registered, token: loggedIn.body.token, user: loggedIn.body.user }
}

before(async () => {
  if (!MONGO_URI) return
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'integration-test-secret'
  await mongoose.connect(MONGO_URI)
  await mongoose.connection.dropDatabase()
  const User = require('../models/User')
  const Worker = require('../models/Worker')
  await Worker.init()
  await User.create({
    name: 'Test Admin',
    phone: '01900000000',
    password: await bcrypt.hash('admin-password-1', 4),
    role: 'ADMIN',
    isActive: true,
    isVerified: true,
  })
  const app = require('../server')
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { phone: '01900000000', password: 'admin-password-1' },
  })
  assert.equal(login.status, 200)
  adminToken = login.body.token
})

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve))
  if (MONGO_URI) await mongoose.disconnect()
})

test('agent registration creates a pending profile; unapproved agent cannot add workers', { skip }, async () => {
  const noArea = await request('/api/auth/register', {
    method: 'POST',
    body: { name: 'Agent One', phone: '01710000001', password: 'agent-password-1', role: 'AGENT' },
  })
  assert.equal(noArea.status, 400)

  const { registered, token } = await registerAndLogin({
    name: 'Agent One',
    phone: '01710000001',
    password: 'agent-password-1',
    role: 'AGENT',
    area: 'Panchlaish',
    organizationName: 'Panchlaish Workers Society',
    address: 'Road 2, Panchlaish',
  })
  agentToken = token
  assert.equal(registered.body.user.role, 'AGENT')
  assert.equal(registered.body.agent.isApproved, false)
  agentProfileId = registered.body.agent.id

  const profile = await request('/api/agents/profile', { token: agentToken })
  assert.equal(profile.status, 200)
  assert.equal(profile.body.agent.isApproved, false)
  assert.equal(profile.body.agent.area, 'পাঁচলাইশ')

  const denied = await request('/api/agents/workers', {
    method: 'POST',
    token: agentToken,
    body: { displayName: 'Too Early', consent: true },
  })
  assert.equal(denied.status, 403)
})

test('customer and worker registration still work; non-admin cannot use admin endpoints', { skip }, async () => {
  const customer = await registerAndLogin({
    name: 'Customer One', phone: '01710000002', password: 'customer-password-1', role: 'CUSTOMER',
  })
  customerToken = customer.token
  const worker = await registerAndLogin({
    name: 'Worker One', phone: '01710000003', password: 'worker-password-1', role: 'WORKER',
  })
  assert.equal(worker.user.role, 'WORKER')

  const forbidden = await request('/api/admin/stats', { token: customerToken })
  assert.equal(forbidden.status, 403)
  const unauthenticated = await request('/api/admin/stats')
  assert.equal(unauthenticated.status, 401)
})

test('approved agent adds a phoneless worker who is publicly searchable', { skip }, async () => {
  const approved = await request(`/api/admin/agents/${agentProfileId}/approval`, {
    method: 'PATCH',
    token: adminToken,
    body: { isApproved: true },
  })
  assert.equal(approved.status, 200)
  assert.equal(approved.body.agent.isApproved, true)

  const noConsent = await request('/api/agents/workers', {
    method: 'POST',
    token: agentToken,
    body: { displayName: 'Karim Offline', consent: false },
  })
  assert.equal(noConsent.status, 400)

  const created = await request('/api/agents/workers', {
    method: 'POST',
    token: agentToken,
    body: {
      displayName: 'Karim Offline',
      category: 'Plumbing',
      professions: ['Plumber', 'Electrician'],
      skills: ['Pipe fitting'],
      expectedWage: 900,
      workingAreas: ['Panchlaish', 'Agrabad'],
      address: 'House 5, Road 2, Panchlaishh',
      experienceYears: 7,
      availability: 'AVAILABLE',
      bio: 'Experienced plumber, reachable through the agent.',
      consent: true,
    },
  })
  assert.equal(created.status, 201, JSON.stringify(created.body))
  assert.equal(created.body.worker.user ?? null, null)
  assert.equal(created.body.worker.canonicalArea, 'পাঁচলাইশ')
  offlineWorkerId = created.body.worker._id

  const mine = await request('/api/agents/workers', { token: agentToken })
  assert.equal(mine.status, 200)
  assert.equal(mine.body.workers.length, 1)
  assert.equal(mine.body.workers[0].displayName, 'Karim Offline')
  assert.equal(mine.body.workers[0].isActive, true)
  assert.equal(mine.body.workers[0].canonicalArea, 'পাঁচলাইশ')

  for (const query of ['location=Panchlaish', 'location=Khulshi,Agrabad', 'search=Plumber', 'search=Electrician', 'search=Karim']) {
    const found = await request(`/api/workers?${query}`)
    assert.equal(found.status, 200)
    const match = found.body.workers.find((worker) => String(worker._id) === String(offlineWorkerId))
    assert.ok(match, `public search ${query} should find the offline worker`)
    assert.equal(match.name, 'Karim Offline')
    assert.equal(match.isAgentManaged, true)
    assert.equal(match.hasAccount, false)
  }

  const detail = await request(`/api/workers/${offlineWorkerId}`)
  assert.equal(detail.status, 200)
  assert.equal(detail.body.worker.name, 'Karim Offline')
  assert.equal(detail.body.worker.hasAccount, false)
})

test('direct booking is rejected; agent-assisted booking runs to completion', { skip }, async () => {
  const direct = await request('/api/bookings', {
    method: 'POST',
    token: customerToken,
    body: { workerId: offlineWorkerId, hiringMethod: 'DIRECT' },
  })
  assert.equal(direct.status, 400)

  const assisted = await request('/api/bookings', {
    method: 'POST',
    token: customerToken,
    body: { workerId: offlineWorkerId, hiringMethod: 'AGENT_ASSISTED', message: 'Fix a leaking pipe' },
  })
  assert.equal(assisted.status, 201, JSON.stringify(assisted.body))
  const bookingId = assisted.body.booking._id

  for (const status of ['WORKER_CONTACTED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED']) {
    const updated = await request(`/api/bookings/${bookingId}/status`, {
      method: 'PATCH',
      token: agentToken,
      body: { status },
    })
    assert.equal(updated.status, 200, `${status}: ${JSON.stringify(updated.body)}`)
    assert.equal(updated.body.booking.status, status)
  }

  const history = await request('/api/bookings/mine', { token: customerToken })
  assert.equal(history.body.bookings[0].worker.displayName, 'Karim Offline')
})

test('admin stats breakdowns and agent worker counts are correct', { skip }, async () => {
  const stats = await request('/api/admin/stats', { token: adminToken })
  assert.equal(stats.status, 200)
  assert.deepEqual(stats.body.stats.usersByRole, { customers: 1, workers: 1, agents: 1 })
  assert.deepEqual(stats.body.stats.workersByType, { direct: 0, agentManaged: 1, offline: 1 })
  assert.equal(stats.body.stats.bookingsByStatus.COMPLETED, 1)
  assert.equal(stats.body.stats.pendingAgents, 0)

  const agents = await request('/api/admin/agents', { token: adminToken })
  assert.equal(agents.body.agents[0].workerCount, 1)
  assert.equal(agents.body.agents[0].organizationName, 'Panchlaish Workers Society')

  const bookings = await request('/api/admin/bookings', { token: adminToken })
  assert.equal(bookings.body.bookings[0].worker.displayName, 'Karim Offline')
  assert.equal(bookings.body.bookings[0].agent.user.name, 'Agent One')
})

test('admin worker status toggle hides and restores the worker publicly', { skip }, async () => {
  const off = await request(`/api/admin/workers/${offlineWorkerId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: false },
  })
  assert.equal(off.status, 200)
  let found = await request('/api/workers?search=Karim')
  assert.equal(found.body.workers.length, 0)

  const on = await request(`/api/admin/workers/${offlineWorkerId}/status`, {
    method: 'PATCH',
    token: adminToken,
    body: { isActive: true },
  })
  assert.equal(on.status, 200)
  found = await request('/api/workers?search=Karim')
  assert.equal(found.body.workers.length, 1)
})

test('security: headers, NoSQL guard, payload limits, cross-agent isolation', { skip }, async () => {
  const health = await fetch(`${baseUrl}/api/health`)
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(health.headers.get('x-frame-options'), 'DENY')
  assert.match(health.headers.get('permissions-policy') || '', /geolocation=\(self\)/)
  assert.equal(health.headers.get('x-powered-by'), null)

  const operatorLogin = await request('/api/auth/login', {
    method: 'POST',
    body: { phone: { $gt: '' }, password: 'whatever-password' },
  })
  assert.equal(operatorLogin.status, 400)

  const dottedKey = await request('/api/auth/login', {
    method: 'POST',
    body: { 'phone.$gt': '', password: 'whatever-password' },
  })
  assert.equal(dottedKey.status, 400)

  const operatorQuery = await request('/api/workers?search%5B%24gt%5D=x')
  assert.equal(operatorQuery.status, 400)

  const oversized = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'x'.repeat(1100000), phone: '01719999999', password: 'long-password-1' }),
  })
  assert.equal(oversized.status, 413)

  const badImage = await request(`/api/agents/workers/${offlineWorkerId}`, {
    method: 'PATCH',
    token: agentToken,
    body: { profileImage: 'javascript:alert(1)' },
  })
  assert.equal(badImage.status, 400)
  const badDataImage = await request(`/api/agents/workers/${offlineWorkerId}`, {
    method: 'PATCH',
    token: agentToken,
    body: { profileImage: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==' },
  })
  assert.equal(badDataImage.status, 400)

  // A second approved agent must not edit the first agent's worker or
  // transition the first agent's booking.
  const other = await registerAndLogin({
    name: 'Agent Two', phone: '01710000004', password: 'agent-password-2',
    role: 'AGENT', area: 'Agrabad',
  })
  await request(`/api/admin/agents/${other.registered.body.agent.id}/approval`, {
    method: 'PATCH', token: adminToken, body: { isApproved: true },
  })
  const crossEdit = await request(`/api/agents/workers/${offlineWorkerId}`, {
    method: 'PATCH', token: other.token, body: { expectedWage: 1 },
  })
  assert.equal(crossEdit.status, 404)

  const booking = await request('/api/bookings', {
    method: 'POST', token: customerToken,
    body: { workerId: offlineWorkerId, hiringMethod: 'AGENT_ASSISTED' },
  })
  assert.equal(booking.status, 201)
  const crossTransition = await request(`/api/bookings/${booking.body.booking._id}/status`, {
    method: 'PATCH', token: other.token, body: { status: 'ACCEPTED' },
  })
  assert.equal(crossTransition.status, 403)
})

test('1000-worker load sanity: public search and admin stats stay fast', { skip }, async () => {
  const Worker = require('../models/Worker')
  const professions = ['Plumber', 'Electrician', 'Mason', 'Painter', 'Cleaner']
  const areas = ['পাঁচলাইশ', 'আগ্রাবাদ', 'খুলশী', 'হালিশহর', 'চকবাজার']
  const docs = []
  for (let i = 0; i < 1000; i += 1) {
    const kind = i % 10
    docs.push({
      // 40% direct (own account), 30% agent-managed with account,
      // 30% offline/phoneless managed by the agent.
      ...(kind < 7 ? { user: new mongoose.Types.ObjectId() } : {}),
      agent: kind < 4 ? null : agentProfileId,
      agentConsent: kind >= 4,
      displayName: kind >= 7 ? `Offline Worker ${i}` : '',
      category: 'General',
      profession: professions[i % professions.length],
      skills: ['General work'],
      expectedWage: 500 + (i % 10) * 100,
      workingAreas: [areas[i % areas.length]],
      canonicalArea: areas[i % areas.length],
      availability: 'AVAILABLE',
      experienceYears: i % 20,
      isActive: true,
    })
  }
  await Worker.insertMany(docs)

  const timed = async (label, path, token) => {
    const started = Date.now()
    const result = await request(path, { token })
    const elapsed = Date.now() - started
    console.log(`[load] ${label}: ${elapsed} ms (status ${result.status})`)
    assert.equal(result.status, 200)
    assert.ok(elapsed < 5000, `${label} took ${elapsed} ms`)
    return result
  }

  const byArea = await timed('public search by area (1001 workers)', '/api/workers?location=Panchlaish&limit=12')
  assert.ok(byArea.body.pagination.total >= 200)
  const byProfession = await timed('public search by profession', '/api/workers?search=Plumber&limit=12')
  assert.ok(byProfession.body.pagination.total >= 200)
  const stats = await timed('admin stats (1001 workers)', '/api/admin/stats', adminToken)
  assert.equal(stats.body.stats.workers, 1001)
  assert.equal(stats.body.stats.workersByType.offline, 301)
})
