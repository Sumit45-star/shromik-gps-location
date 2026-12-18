// In-app messaging against a real MongoDB + Socket.IO.
// Skipped unless SHROMIK_TEST_MONGO_URI points at a throwaway database, e.g.
//   SHROMIK_TEST_MONGO_URI=mongodb://127.0.0.1:27017/shromik_test npm test
// Uses its own database name so it can run beside the agent-flow suite.
const assert = require('node:assert/strict')
const http = require('node:http')
const { after, before, test } = require('node:test')
const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const { io: ioClient } = require('socket.io-client')

const MONGO_URI = process.env.SHROMIK_TEST_MONGO_URI
const skip = MONGO_URI ? false : 'SHROMIK_TEST_MONGO_URI not set'

let server
let baseUrl
let adminToken
let customerToken
let customerId
let workerToken
let workerProfileId
let agentToken
let outsiderToken
let directBookingId
let agentBookingId
const sockets = []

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

const connectSocket = (token) =>
  new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, { auth: { token }, transports: ['websocket'] })
    sockets.push(socket)
    socket.on('connect', () => resolve(socket))
    socket.on('connect_error', reject)
  })

const emitAck = (socket, event, payload) =>
  new Promise((resolve) => socket.emit(event, payload, resolve))

before(async () => {
  if (!MONGO_URI) return
  process.env.JWT_SECRET = 'chat-test-secret'
  await mongoose.connect(MONGO_URI, { dbName: 'shromik_test_chat' })
  await mongoose.connection.dropDatabase()
  const User = require('../models/User')
  const Worker = require('../models/Worker')
  await Worker.init()
  await User.create({
    name: 'Chat Admin',
    phone: '01900000001',
    password: await bcrypt.hash('admin-password-1', 10),
    role: 'ADMIN',
    isActive: true,
    isVerified: true,
  })
  const app = require('../server')
  server = http.createServer(app)
  app.attachChatSocket(server, app.allowedOrigins)
  await new Promise((resolve) => server.listen(0, resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { phone: '01900000001', password: 'admin-password-1' },
  })
  assert.equal(login.status, 200)
  adminToken = login.body.token

  const customer = await registerAndLogin({
    name: 'Chat Customer', phone: '01720000001', password: 'customer-password-1', role: 'CUSTOMER',
  })
  customerToken = customer.token
  customerId = customer.user.id || customer.user._id

  const worker = await registerAndLogin({
    name: 'Chat Worker', phone: '01720000002', password: 'worker-password-1', role: 'WORKER',
  })
  workerToken = worker.token
  const profile = await request('/api/workers/me/profile', { token: workerToken })
  assert.equal(profile.status, 200, JSON.stringify(profile.body))
  workerProfileId = profile.body.worker._id
  const updated = await request('/api/workers/me/profile', {
    method: 'PUT',
    token: workerToken,
    body: {
      category: 'Plumber',
      professions: ['Plumber'],
      workingAreas: ['পাঁচলাইশ'],
      expectedWage: 600,
      availability: 'AVAILABLE',
    },
  })
  assert.equal(updated.status, 200, JSON.stringify(updated.body))

  const agent = await registerAndLogin({
    name: 'Chat Agent', phone: '01720000003', password: 'agent-password-1', role: 'AGENT',
    area: 'Panchlaish',
  })
  agentToken = agent.token
  const agents = await request('/api/admin/agents', { token: adminToken })
  const agentRow = agents.body.agents.find((a) => a.user?.name === 'Chat Agent')
  const approved = await request(`/api/admin/agents/${agentRow._id}/approval`, {
    method: 'PATCH', token: adminToken, body: { isApproved: true },
  })
  assert.equal(approved.status, 200, JSON.stringify(approved.body))

  const offline = await request('/api/agents/workers', {
    method: 'POST',
    token: agentToken,
    body: {
      displayName: 'Offline Mistri',
      consent: true,
      category: 'Electrician',
      professions: ['Electrician'],
      workingAreas: ['পাঁচলাইশ'],
      expectedWage: 500,
    },
  })
  assert.equal(offline.status, 201, JSON.stringify(offline.body))

  const outsider = await registerAndLogin({
    name: 'Chat Outsider', phone: '01720000004', password: 'outsider-password-1', role: 'CUSTOMER',
  })
  outsiderToken = outsider.token

  const direct = await request('/api/bookings', {
    method: 'POST',
    token: customerToken,
    body: { workerId: workerProfileId, hiringMethod: 'DIRECT', message: 'Assalamu alaikum, kal ashte parben?' },
  })
  assert.equal(direct.status, 201, JSON.stringify(direct.body))
  directBookingId = direct.body.booking._id

  const assisted = await request('/api/bookings', {
    method: 'POST',
    token: customerToken,
    body: { workerId: offline.body.worker._id, hiringMethod: 'AGENT_ASSISTED' },
  })
  assert.equal(assisted.status, 201, JSON.stringify(assisted.body))
  agentBookingId = assisted.body.booking._id
})

after(async () => {
  for (const socket of sockets) socket.disconnect()
  if (server) await new Promise((resolve) => server.close(resolve))
  if (MONGO_URI) await mongoose.disconnect()
})

test('no booking means no thread; unauthenticated and admin are rejected', { skip }, async () => {
  const randomId = new mongoose.Types.ObjectId().toString()
  const missing = await request(`/api/messages/conversations/${randomId}/messages`, { token: customerToken })
  assert.equal(missing.status, 404)

  const anon = await request('/api/messages/conversations')
  assert.equal(anon.status, 401)

  const admin = await request('/api/messages/conversations', { token: adminToken })
  assert.equal(admin.status, 403)
  const adminThread = await request(`/api/messages/conversations/${directBookingId}/messages`, { token: adminToken })
  assert.equal(adminThread.status, 403)
})

test('booking opens the thread with system + seed messages; participants can read/send', { skip }, async () => {
  const history = await request(`/api/messages/conversations/${directBookingId}/messages`, { token: workerToken })
  assert.equal(history.status, 200, JSON.stringify(history.body))
  assert.equal(history.body.conversation.counterpart.name, 'Chat Customer')
  const types = history.body.messages.map((m) => m.type)
  assert.deepEqual(types, ['SYSTEM', 'USER'])
  assert.equal(history.body.messages[0].systemKey, 'BOOKING_PENDING')
  assert.match(history.body.messages[1].body, /Assalamu alaikum/)

  const sent = await request(`/api/messages/conversations/${directBookingId}/messages`, {
    method: 'POST', token: workerToken, body: { body: 'Wa alaikum assalam, parbo in sha Allah.' },
  })
  assert.equal(sent.status, 201, JSON.stringify(sent.body))

  const empty = await request(`/api/messages/conversations/${directBookingId}/messages`, {
    method: 'POST', token: workerToken, body: { body: '   ' },
  })
  assert.equal(empty.status, 400)
  const tooLong = await request(`/api/messages/conversations/${directBookingId}/messages`, {
    method: 'POST', token: workerToken, body: { body: 'x'.repeat(1001) },
  })
  assert.equal(tooLong.status, 400)
  const injection = await request(`/api/messages/conversations/${directBookingId}/messages`, {
    method: 'POST', token: workerToken, body: { body: { $gt: '' } },
  })
  assert.equal(injection.status, 400)
})

test('non-participant cannot read, send, or join the thread', { skip }, async () => {
  const read = await request(`/api/messages/conversations/${directBookingId}/messages`, { token: outsiderToken })
  assert.equal(read.status, 403)
  const send = await request(`/api/messages/conversations/${directBookingId}/messages`, {
    method: 'POST', token: outsiderToken, body: { body: 'hello?' },
  })
  assert.equal(send.status, 403)
  const list = await request('/api/messages/conversations', { token: outsiderToken })
  assert.equal(list.status, 200)
  assert.equal(list.body.conversations.length, 0)

  const socket = await connectSocket(outsiderToken)
  const join = await emitAck(socket, 'chat:join', { bookingId: directBookingId })
  assert.equal(join.ok, false)
  assert.equal(join.status, 403)
  const socketSend = await emitAck(socket, 'chat:send', { bookingId: directBookingId, body: 'hi' })
  assert.equal(socketSend.ok, false)
})

test('unread counts and mark-read work per participant', { skip }, async () => {
  const before = await request('/api/messages/unread-count', { token: customerToken })
  assert.equal(before.status, 200)
  assert.ok(before.body.unreadCount >= 1, JSON.stringify(before.body))

  const list = await request('/api/messages/conversations', { token: customerToken })
  const direct = list.body.conversations.find((c) => c.bookingId === directBookingId)
  assert.ok(direct.unreadCount >= 1)
  assert.equal(direct.counterpart.role, 'WORKER')

  const read = await request(`/api/messages/conversations/${directBookingId}/read`, {
    method: 'POST', token: customerToken, body: {},
  })
  assert.equal(read.status, 200)
  const after = await request('/api/messages/conversations', { token: customerToken })
  const directAfter = after.body.conversations.find((c) => c.bookingId === directBookingId)
  assert.equal(directAfter.unreadCount, 0)
})

test('agent-assisted thread is customer <-> agent, labelled on behalf of worker', { skip }, async () => {
  const customerList = await request('/api/messages/conversations', { token: customerToken })
  const assisted = customerList.body.conversations.find((c) => c.bookingId === agentBookingId)
  assert.ok(assisted, JSON.stringify(customerList.body))
  assert.equal(assisted.counterpart.role, 'AGENT')
  assert.equal(assisted.counterpart.name, 'Chat Agent')
  assert.equal(assisted.counterpart.onBehalfOfWorker, 'Offline Mistri')

  const agentList = await request('/api/messages/conversations', { token: agentToken })
  const agentThread = agentList.body.conversations.find((c) => c.bookingId === agentBookingId)
  assert.ok(agentThread)
  assert.equal(agentThread.counterpart.role, 'CUSTOMER')

  const sent = await request(`/api/messages/conversations/${agentBookingId}/messages`, {
    method: 'POST', token: agentToken, body: { body: 'Mistri ke janiye dichhi.' },
  })
  assert.equal(sent.status, 201)

  // The direct worker is not part of the agent thread.
  const workerRead = await request(`/api/messages/conversations/${agentBookingId}/messages`, { token: workerToken })
  assert.equal(workerRead.status, 403)
})

test('socket delivers messages live between participants; status change posts system message', { skip }, async () => {
  const customerSocket = await connectSocket(customerToken)
  const workerSocket = await connectSocket(workerToken)
  const joinA = await emitAck(customerSocket, 'chat:join', { bookingId: directBookingId })
  const joinB = await emitAck(workerSocket, 'chat:join', { bookingId: directBookingId })
  assert.equal(joinA.ok, true)
  assert.equal(joinB.ok, true)

  const received = new Promise((resolve) => {
    workerSocket.on('chat:message', (message) => {
      if (message.body === 'Live message from customer') resolve(message)
    })
  })
  const ack = await emitAck(customerSocket, 'chat:send', {
    bookingId: directBookingId, body: 'Live message from customer',
  })
  assert.equal(ack.ok, true, JSON.stringify(ack))
  const delivered = await received
  assert.equal(delivered.senderId, String(customerId))

  const accepted = await request(`/api/bookings/${directBookingId}/status`, {
    method: 'PATCH', token: workerToken, body: { status: 'ACCEPTED' },
  })
  assert.equal(accepted.status, 200, JSON.stringify(accepted.body))
  const history = await request(`/api/messages/conversations/${directBookingId}/messages`, { token: customerToken })
  const systemKeys = history.body.messages.filter((m) => m.type === 'SYSTEM').map((m) => m.systemKey)
  assert.ok(systemKeys.includes('BOOKING_ACCEPTED'), JSON.stringify(systemKeys))
})
