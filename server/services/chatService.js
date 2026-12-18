const mongoose = require('mongoose')
const Agent = require('../models/Agent')
const Booking = require('../models/Booking')
const Message = require('../models/Message')
const Worker = require('../models/Worker')

// Chat participants are derived from the booking, never from client input:
// - DIRECT booking: customer <-> worker (the worker's account)
// - AGENT_ASSISTED booking: customer <-> assigned agent, who relays to the
//   worker (essential when the worker has no phone/smartphone). The worker
//   account, if any, is not a chat participant in that thread.
// Admins are not participants and cannot read other people's chats.

class ChatError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Set by the socket layer so REST/booking events can push live updates.
let emitter = null
const setChatEmitter = (fn) => { emitter = fn }
const emitToThread = (bookingId, event, payload, participantIds = []) => {
  if (emitter) emitter(bookingId, event, payload, participantIds)
}

const sameId = (a, b) => a && b && String(a) === String(b)

const loadBooking = (bookingId) =>
  Booking.findById(bookingId)
    .populate({ path: 'customer', select: 'name role' })
    .populate({
      path: 'worker',
      select: 'user displayName profession category',
      populate: { path: 'user', select: 'name role' },
    })
    .populate({
      path: 'agent',
      select: 'user organizationName',
      populate: { path: 'user', select: 'name role' },
    })

// The two chat participants for a booking as user ids + display info.
const participantsOf = (booking) => {
  const customer = booking.customer
    ? { id: booking.customer._id, name: booking.customer.name, role: 'CUSTOMER' }
    : null
  let other = null
  if (booking.hiringMethod === 'AGENT_ASSISTED' && booking.agent?.user) {
    other = {
      id: booking.agent.user._id,
      name: booking.agent.user.name,
      role: 'AGENT',
      // Shown so the customer knows they are talking to the agent on the
      // worker's behalf, not to the worker directly.
      onBehalfOfWorker:
        booking.worker?.user?.name || booking.worker?.displayName || '',
    }
  } else if (booking.worker?.user) {
    other = {
      id: booking.worker.user._id,
      name: booking.worker.user.name,
      role: 'WORKER',
    }
  }
  return [customer, other].filter(Boolean)
}

const serializeMessage = (message) => ({
  id: String(message._id),
  bookingId: String(message.booking),
  senderId: String(message.sender),
  type: message.type,
  systemKey: message.systemKey || null,
  body: message.body || '',
  readBy: (message.readBy || []).map((entry) => ({
    userId: String(entry.user),
    readAt: entry.readAt,
  })),
  createdAt: message.createdAt,
})

// Resolve a booking thread for a user, enforcing membership. No booking
// means no thread exists at all (chat opens only after a booking is sent).
const getThreadContext = async (bookingId, user) => {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new ChatError(400, 'Invalid booking ID')
  }
  const booking = await loadBooking(bookingId)
  if (!booking) throw new ChatError(404, 'Booking not found')
  const participants = participantsOf(booking)
  const me = participants.find((p) => sameId(p.id, user._id))
  if (!me) {
    throw new ChatError(403, 'You are not a participant in this conversation')
  }
  const counterpart = participants.find((p) => !sameId(p.id, user._id)) || null
  return { booking, participants, me, counterpart }
}

const serializeConversation = (booking, user, lastMessage, unreadCount) => {
  const participants = participantsOf(booking)
  const counterpart =
    participants.find((p) => !sameId(p.id, user._id)) || null
  return {
    bookingId: String(booking._id),
    status: booking.status,
    hiringMethod: booking.hiringMethod,
    workerName:
      booking.worker?.user?.name || booking.worker?.displayName || '',
    profession: booking.worker?.profession || '',
    counterpart: counterpart
      ? {
          id: String(counterpart.id),
          name: counterpart.name,
          role: counterpart.role,
          onBehalfOfWorker: counterpart.onBehalfOfWorker || '',
        }
      : null,
    lastMessage: lastMessage ? serializeMessage(lastMessage) : null,
    unreadCount,
    updatedAt: lastMessage ? lastMessage.createdAt : booking.updatedAt,
  }
}

// Bookings whose chat thread this user belongs to.
const myBookingFilter = async (user) => {
  const clauses = [{ customer: user._id }]
  if (user.role === 'WORKER') {
    const worker = await Worker.findOne({ user: user._id }).select('_id')
    if (worker) clauses.push({ worker: worker._id, hiringMethod: 'DIRECT' })
  }
  if (user.role === 'AGENT') {
    const agent = await Agent.findOne({ user: user._id }).select('_id')
    if (agent) clauses.push({ agent: agent._id })
  }
  return { $or: clauses }
}

const unreadForBookings = async (bookingIds, userId) => {
  if (!bookingIds.length) return new Map()
  const rows = await Message.aggregate([
    {
      $match: {
        booking: { $in: bookingIds },
        sender: { $ne: new mongoose.Types.ObjectId(String(userId)) },
        'readBy.user': { $ne: new mongoose.Types.ObjectId(String(userId)) },
      },
    },
    { $group: { _id: '$booking', count: { $sum: 1 } } },
  ])
  return new Map(rows.map((row) => [String(row._id), row.count]))
}

const listConversations = async (user) => {
  const filter = await myBookingFilter(user)
  const bookings = await Booking.find(filter)
    .populate({ path: 'customer', select: 'name role' })
    .populate({
      path: 'worker',
      select: 'user displayName profession category',
      populate: { path: 'user', select: 'name role' },
    })
    .populate({
      path: 'agent',
      select: 'user organizationName',
      populate: { path: 'user', select: 'name role' },
    })
    .sort({ updatedAt: -1 })
    .limit(100)
  const ids = bookings.map((b) => b._id)
  const [unread, lastMessages] = await Promise.all([
    unreadForBookings(ids, user._id),
    ids.length
      ? Message.aggregate([
          { $match: { booking: { $in: ids } } },
          { $sort: { createdAt: -1 } },
          { $group: { _id: '$booking', message: { $first: '$$ROOT' } } },
        ])
      : [],
  ])
  const lastByBooking = new Map(
    lastMessages.map((row) => [String(row._id), row.message])
  )
  return bookings
    .map((booking) =>
      serializeConversation(
        booking,
        user,
        lastByBooking.get(String(booking._id)),
        unread.get(String(booking._id)) || 0
      )
    )
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
}

const totalUnread = async (user) => {
  const filter = await myBookingFilter(user)
  const bookings = await Booking.find(filter).select('_id')
  const unread = await unreadForBookings(bookings.map((b) => b._id), user._id)
  return [...unread.values()].reduce((sum, n) => sum + n, 0)
}

const getHistory = async (bookingId, user, { limit = 50, before } = {}) => {
  const context = await getThreadContext(bookingId, user)
  const cappedLimit = Math.min(Math.max(Number(limit) || 50, 1), 100)
  const query = { booking: context.booking._id }
  if (before) {
    const beforeDate = new Date(before)
    if (!Number.isNaN(beforeDate.getTime())) query.createdAt = { $lt: beforeDate }
  }
  const messages = await Message.find(query)
    .sort({ createdAt: -1 })
    .limit(cappedLimit)
    .lean()
  messages.reverse()
  return {
    conversation: serializeConversation(context.booking, user, null, 0),
    messages: messages.map(serializeMessage),
  }
}

// Simple per-user send throttle (in-memory, same limitation as auth limits).
const SEND_WINDOW_MS = 60 * 1000
const SEND_MAX_PER_WINDOW = 30
const sendLog = new Map()
const checkSendRate = (userId) => {
  const now = Date.now()
  const key = String(userId)
  const recent = (sendLog.get(key) || []).filter((t) => now - t < SEND_WINDOW_MS)
  if (recent.length >= SEND_MAX_PER_WINDOW) {
    throw new ChatError(429, 'Too many messages. Please wait a moment.')
  }
  recent.push(now)
  sendLog.set(key, recent)
  if (sendLog.size > 10000) {
    for (const [k, times] of sendLog) {
      if (!times.length || now - times[times.length - 1] >= SEND_WINDOW_MS) sendLog.delete(k)
    }
  }
}

const sendMessage = async (bookingId, user, body) => {
  if (typeof body !== 'string' || !body.trim()) {
    throw new ChatError(400, 'Message cannot be empty')
  }
  if (body.trim().length > 1000) {
    throw new ChatError(400, 'Message must be 1000 characters or fewer')
  }
  const context = await getThreadContext(bookingId, user)
  checkSendRate(user._id)
  const message = await Message.create({
    booking: context.booking._id,
    sender: user._id,
    type: 'USER',
    body: body.trim(),
    readBy: [{ user: user._id, readAt: new Date() }],
  })
  const serialized = serializeMessage(message)
  emitToThread(String(context.booking._id), 'chat:message', serialized, context.participants.map((p) => String(p.id)))
  return serialized
}

const markRead = async (bookingId, user) => {
  const context = await getThreadContext(bookingId, user)
  const result = await Message.updateMany(
    {
      booking: context.booking._id,
      sender: { $ne: user._id },
      'readBy.user': { $ne: user._id },
    },
    { $push: { readBy: { user: user._id, readAt: new Date() } } }
  )
  emitToThread(String(context.booking._id), 'chat:read', {
    bookingId: String(context.booking._id),
    userId: String(user._id),
  }, context.participants.map((p) => String(p.id)))
  return { updated: result.modifiedCount || 0 }
}

// Booking lifecycle events land in the thread as system messages. Failures
// here must never break the booking action itself.
const postSystemMessage = async (booking, status, actorUserId) => {
  try {
    const message = await Message.create({
      booking: booking._id,
      sender: actorUserId,
      type: 'SYSTEM',
      systemKey: `BOOKING_${status}`,
      body: '',
      readBy: [{ user: actorUserId, readAt: new Date() }],
    })
    const loaded = await loadBooking(booking._id)
    const ids = loaded ? participantsOf(loaded).map((p) => String(p.id)) : []
    emitToThread(String(booking._id), 'chat:message', serializeMessage(message), ids)
    return message
  } catch (error) {
    console.error('Chat system message failed:', error.message)
    return null
  }
}

// The customer's booking note becomes the first chat message.
const seedBookingMessage = async (booking, customerUserId, body) => {
  if (!body || !body.trim()) return null
  try {
    const message = await Message.create({
      booking: booking._id,
      sender: customerUserId,
      type: 'USER',
      body: body.trim().slice(0, 1000),
      readBy: [{ user: customerUserId, readAt: new Date() }],
    })
    const loaded = await loadBooking(booking._id)
    const ids = loaded ? participantsOf(loaded).map((p) => String(p.id)) : []
    emitToThread(String(booking._id), 'chat:message', serializeMessage(message), ids)
    return message
  } catch (error) {
    console.error('Chat seed message failed:', error.message)
    return null
  }
}

module.exports = {
  ChatError,
  setChatEmitter,
  participantsOf,
  getThreadContext,
  listConversations,
  totalUnread,
  getHistory,
  sendMessage,
  markRead,
  postSystemMessage,
  seedBookingMessage,
  serializeMessage,
}
