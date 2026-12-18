const jwt = require('jsonwebtoken')
const { Server } = require('socket.io')
const User = require('../models/User')
const {
  ChatError,
  setChatEmitter,
  getThreadContext,
  sendMessage,
  markRead,
} = require('../services/chatService')

// Real-time chat over Socket.IO. Every socket is JWT-authenticated (same
// token as REST) and every join/send/read re-checks booking participation
// through chatService, so a socket can never reach a thread it is not in.
const attachChatSocket = (httpServer, allowedOrigins = []) => {
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
        return callback(new Error('Origin is not allowed by CORS'))
      },
    },
    maxHttpBufferSize: 64 * 1024,
  })

  io.use(async (socket, next) => {
    try {
      if (!process.env.JWT_SECRET) return next(new Error('Authentication unavailable'))
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization || '').replace(/^Bearer\s+/i, '')
      if (!token) return next(new Error('Access denied. No token provided.'))
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      const user = await User.findById(decoded.id).select('-password')
      if (!user || !user.isActive) return next(new Error('User not found or account inactive'))
      socket.data.user = user
      return next()
    } catch {
      return next(new Error('Invalid or expired token'))
    }
  })

  // REST sends and booking status changes push into the live thread, and a
  // lightweight notification goes to each participant's personal room so
  // dashboard unread badges update even when the thread is not open.
  setChatEmitter((bookingId, event, payload, participantIds = []) => {
    io.to(`booking:${bookingId}`).emit(event, payload)
    if (event === 'chat:message') {
      for (const participantId of participantIds) {
        io.to(`user:${participantId}`).emit('chat:notification', {
          bookingId,
          message: payload,
        })
      }
    }
  })

  io.on('connection', (socket) => {
    const user = socket.data.user
    socket.join(`user:${user._id}`)

    const fail = (ack, error) => {
      if (typeof ack === 'function') {
        ack({
          ok: false,
          status: error instanceof ChatError ? error.status : 500,
          message:
            error instanceof ChatError ? error.message : 'Messaging request failed',
        })
      }
    }

    socket.on('chat:join', async (payload, ack) => {
      try {
        const bookingId = payload?.bookingId
        await getThreadContext(bookingId, user)
        await socket.join(`booking:${bookingId}`)
        if (typeof ack === 'function') ack({ ok: true, bookingId })
      } catch (error) {
        fail(ack, error)
      }
    })

    socket.on('chat:leave', async (payload, ack) => {
      if (payload?.bookingId) await socket.leave(`booking:${payload.bookingId}`)
      if (typeof ack === 'function') ack({ ok: true })
    })

    socket.on('chat:send', async (payload, ack) => {
      try {
        const message = await sendMessage(payload?.bookingId, user, payload?.body)
        if (typeof ack === 'function') ack({ ok: true, message })
      } catch (error) {
        fail(ack, error)
      }
    })

    socket.on('chat:read', async (payload, ack) => {
      try {
        const result = await markRead(payload?.bookingId, user)
        if (typeof ack === 'function') ack({ ok: true, ...result })
      } catch (error) {
        fail(ack, error)
      }
    })
  })

  return io
}

module.exports = { attachChatSocket }
