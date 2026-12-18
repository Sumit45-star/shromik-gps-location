const {
  ChatError,
  listConversations,
  totalUnread,
  getHistory,
  sendMessage,
  markRead,
} = require('../services/chatService')

const handle = (res, error, fallback) => {
  if (error instanceof ChatError) {
    return res.status(error.status).json({ success: false, message: error.message })
  }
  console.error(fallback, error.message)
  return res.status(500).json({ success: false, message: 'Messaging request failed' })
}

const getConversations = async (req, res) => {
  try {
    const conversations = await listConversations(req.user)
    return res.status(200).json({ success: true, conversations })
  } catch (error) {
    return handle(res, error, 'Conversation list error:')
  }
}

const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await totalUnread(req.user)
    return res.status(200).json({ success: true, unreadCount })
  } catch (error) {
    return handle(res, error, 'Unread count error:')
  }
}

const getMessages = async (req, res) => {
  try {
    const result = await getHistory(req.params.bookingId, req.user, {
      limit: req.query.limit,
      before: req.query.before,
    })
    return res.status(200).json({ success: true, ...result })
  } catch (error) {
    return handle(res, error, 'Message history error:')
  }
}

const postMessage = async (req, res) => {
  try {
    const message = await sendMessage(req.params.bookingId, req.user, req.body?.body)
    return res.status(201).json({ success: true, message })
  } catch (error) {
    return handle(res, error, 'Message send error:')
  }
}

const postRead = async (req, res) => {
  try {
    const result = await markRead(req.params.bookingId, req.user)
    return res.status(200).json({ success: true, ...result })
  } catch (error) {
    return handle(res, error, 'Message read error:')
  }
}

module.exports = { getConversations, getUnreadCount, getMessages, postMessage, postRead }
