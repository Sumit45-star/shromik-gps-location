import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { api, getAccessToken, SOCKET_URL } from './api'
import { useLanguage } from './LanguageContext'
import { formatNumber, professionName, translateError } from './translations'

// In-app chat, one thread per booking. The thread opens when a booking is
// sent; for agent-assisted bookings the customer talks to the agent, who
// relays to the worker. Styles reuse the dashboard's existing panels,
// buttons and inputs — no new design language.
const copy = {
  bn: {
    title: 'বার্তা',
    empty: 'এখনো কোনো কথোপকথন নেই। বুকিং পাঠালেই এখানে কথা বলা যাবে।',
    choose: 'তালিকা থেকে একটি কথোপকথন বেছে নিন।',
    placeholder: 'বার্তা লিখুন…',
    send: 'পাঠান',
    sending: 'পাঠানো হচ্ছে…',
    loading: 'বার্তা লোড হচ্ছে…',
    loadFailed: 'বার্তা লোড করা যায়নি।',
    sendFailed: 'বার্তা পাঠানো যায়নি।',
    agentLabel: 'এজেন্ট',
    workerLabel: 'কর্মী',
    customerLabel: 'গ্রাহক',
    onBehalf: 'কর্মীর পক্ষে এজেন্টের সাথে কথা হচ্ছে',
    forWorker: 'কর্মী',
    unread: 'অপঠিত বার্তা',
    system: {
      BOOKING_PENDING: 'বুকিং অনুরোধ পাঠানো হয়েছে। এখন থেকে এখানে কথা বলা যাবে।',
      BOOKING_WORKER_CONTACTED: 'কর্মীর সাথে যোগাযোগ করা হয়েছে।',
      BOOKING_ACCEPTED: 'বুকিং গ্রহণ করা হয়েছে।',
      BOOKING_REJECTED: 'বুকিং প্রত্যাখ্যান করা হয়েছে।',
      BOOKING_IN_PROGRESS: 'কাজ শুরু হয়েছে।',
      BOOKING_COMPLETED: 'কাজ সম্পন্ন হয়েছে।',
      BOOKING_CANCELLED: 'বুকিং বাতিল করা হয়েছে।',
    },
  },
  en: {
    title: 'Messages',
    empty: 'No conversations yet. Chat opens here once a booking is sent.',
    choose: 'Choose a conversation from the list.',
    placeholder: 'Write a message…',
    send: 'Send',
    sending: 'Sending…',
    loading: 'Loading messages…',
    loadFailed: 'Messages could not be loaded.',
    sendFailed: 'Message could not be sent.',
    agentLabel: 'Agent',
    workerLabel: 'Worker',
    customerLabel: 'Customer',
    onBehalf: 'Chatting with the agent on behalf of the worker',
    forWorker: 'Worker',
    unread: 'Unread messages',
    system: {
      BOOKING_PENDING: 'Booking request sent. You can chat here now.',
      BOOKING_WORKER_CONTACTED: 'The worker has been contacted.',
      BOOKING_ACCEPTED: 'Booking accepted.',
      BOOKING_REJECTED: 'Booking rejected.',
      BOOKING_IN_PROGRESS: 'Work has started.',
      BOOKING_COMPLETED: 'Work completed.',
      BOOKING_CANCELLED: 'Booking cancelled.',
    },
  },
}

const roleLabel = (c, role) =>
  role === 'AGENT' ? c.agentLabel : role === 'WORKER' ? c.workerLabel : c.customerLabel

export default function ChatPanel({ user, onUnreadChange }) {
  const { language } = useLanguage()
  const c = copy[language] || copy.bn
  const [conversations, setConversations] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const socketRef = useRef(null)
  const selectedRef = useRef('')
  selectedRef.current = selectedId
  const threadEndRef = useRef(null)

  const reportUnread = useCallback((list) => {
    if (onUnreadChange) {
      onUnreadChange(list.reduce((sum, item) => sum + (item.unreadCount || 0), 0))
    }
  }, [onUnreadChange])

  const loadConversations = useCallback(async () => {
    try {
      const result = await api.messages.conversations()
      const list = result.conversations || []
      setConversations(list)
      reportUnread(list)
      return list
    } catch (err) {
      setError(err.message || c.loadFailed)
      return []
    } finally {
      setLoading(false)
    }
  }, [c.loadFailed, reportUnread])

  const openThread = useCallback(async (bookingId) => {
    setSelectedId(bookingId)
    setError('')
    try {
      const result = await api.messages.history(bookingId)
      setMessages(result.messages || [])
      await api.messages.markRead(bookingId)
      setConversations((previous) => {
        const next = previous.map((item) =>
          item.bookingId === bookingId ? { ...item, unreadCount: 0 } : item)
        reportUnread(next)
        return next
      })
      socketRef.current?.emit('chat:join', { bookingId })
    } catch (err) {
      setError(err.message || c.loadFailed)
    }
  }, [c.loadFailed, reportUnread])

  useEffect(() => { loadConversations() }, [loadConversations])

  useEffect(() => {
    const token = getAccessToken()
    if (!token) return undefined
    const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket', 'polling'] })
    socketRef.current = socket
    socket.on('connect', () => {
      if (selectedRef.current) socket.emit('chat:join', { bookingId: selectedRef.current })
    })
    socket.on('chat:message', (message) => {
      if (message.bookingId === selectedRef.current) {
        setMessages((previous) =>
          previous.some((item) => item.id === message.id) ? previous : [...previous, message])
        if (message.senderId !== String(user?._id || user?.id)) {
          api.messages.markRead(message.bookingId).catch(() => {})
        }
      }
    })
    socket.on('chat:notification', ({ bookingId, message }) => {
      setConversations((previous) => {
        const exists = previous.some((item) => item.bookingId === bookingId)
        if (!exists) {
          loadConversations()
          return previous
        }
        const next = previous.map((item) => {
          if (item.bookingId !== bookingId) return item
          const isOpen = selectedRef.current === bookingId
          const mine = message.senderId === String(user?._id || user?.id)
          return {
            ...item,
            lastMessage: message,
            updatedAt: message.createdAt,
            unreadCount: isOpen || mine ? item.unreadCount : (item.unreadCount || 0) + 1,
          }
        }).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        reportUnread(next)
        return next
      })
    })
    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [loadConversations, reportUnread, user?._id, user?.id])

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, selectedId])

  const send = async (event) => {
    event.preventDefault()
    const body = draft.trim()
    if (!body || !selectedId || sending) return
    setSending(true)
    setError('')
    try {
      const socket = socketRef.current
      if (socket?.connected) {
        const ack = await new Promise((resolve) => {
          socket.emit('chat:send', { bookingId: selectedId, body }, resolve)
        })
        if (!ack?.ok) throw new Error(ack?.message || c.sendFailed)
        // The thread also receives chat:message; dedupe by id there.
        setMessages((previous) =>
          previous.some((item) => item.id === ack.message.id) ? previous : [...previous, ack.message])
      } else {
        const result = await api.messages.send(selectedId, body)
        setMessages((previous) => [...previous, result.message])
      }
      setDraft('')
      loadConversations()
    } catch (err) {
      setError(err.message || c.sendFailed)
    } finally {
      setSending(false)
    }
  }

  const selected = conversations.find((item) => item.bookingId === selectedId)
  const myId = String(user?._id || user?.id || '')
  const timeText = (value) =>
    new Date(value).toLocaleString(language === 'bn' ? 'bn-BD' : 'en-GB', {
      day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
    })

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-900">{c.title}</h2>
        {conversations.some((item) => item.unreadCount > 0) && (
          <span className="rounded-full bg-[#07865e] px-3 py-1 text-xs font-bold text-white">
            {c.unread}: {formatNumber(conversations.reduce((s, i) => s + (i.unreadCount || 0), 0), language)}
          </span>
        )}
      </div>
      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{translateError(error, language)}</div>}
      {loading ? (
        <p className="py-8 text-center text-sm text-slate-500">{c.loading}</p>
      ) : !conversations.length ? (
        <p className="py-8 text-center text-sm text-slate-500">{c.empty}</p>
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[320px_1fr]">
          <div className="max-h-64 space-y-2 overflow-y-auto lg:max-h-none lg:overflow-visible">
            {conversations.map((item) => (
              <button
                key={item.bookingId}
                type="button"
                onClick={() => openThread(item.bookingId)}
                className={`w-full min-w-0 rounded-xl border p-3 text-left ${item.bookingId === selectedId ? 'border-emerald-300 bg-emerald-50' : 'border-slate-200 bg-white hover:border-emerald-200'}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-bold text-slate-800">{item.counterpart?.name || item.workerName}</span>
                  {item.unreadCount > 0 && (
                    <span className="rounded-full bg-[#07865e] px-2 py-0.5 text-xs font-bold text-white">
                      {formatNumber(item.unreadCount, language)}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  {roleLabel(c, item.counterpart?.role)}
                  {item.profession ? <> · {professionName(item.profession, language)}</> : null}
                  {item.counterpart?.onBehalfOfWorker ? <> · {c.forWorker}: {item.counterpart.onBehalfOfWorker}</> : null}
                </span>
                {item.lastMessage && (
                  <span className="mt-1 block truncate text-sm text-slate-600">
                    {item.lastMessage.type === 'SYSTEM'
                      ? c.system[item.lastMessage.systemKey] || ''
                      : item.lastMessage.body}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="flex min-h-[280px] min-w-0 flex-col rounded-xl border border-slate-200 lg:min-h-[320px]">
            {!selected ? (
              <p className="flex flex-1 items-center justify-center p-6 text-center text-sm text-slate-500">{c.choose}</p>
            ) : (
              <>
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="font-bold text-slate-900">
                    {selected.counterpart?.name || selected.workerName}
                    <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800">
                      {roleLabel(c, selected.counterpart?.role)}
                    </span>
                  </p>
                  {selected.counterpart?.role === 'AGENT' && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {c.onBehalf}
                      {selected.counterpart.onBehalfOfWorker ? <> · {c.forWorker}: {selected.counterpart.onBehalfOfWorker}</> : null}
                    </p>
                  )}
                </div>
                <div className="max-h-[320px] flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-4 lg:max-h-[420px]">
                  {messages.map((message) => message.type === 'SYSTEM' ? (
                    <p key={message.id} className="mx-auto w-fit max-w-full rounded-full bg-slate-100 px-3 py-1 text-center text-xs font-semibold text-slate-600">
                      {c.system[message.systemKey] || ''}
                    </p>
                  ) : (
                    <div key={message.id} className={`flex ${message.senderId === myId ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm sm:max-w-[80%] ${message.senderId === myId ? 'bg-[#07865e] text-white' : 'bg-slate-100 text-slate-800'}`}>
                        <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        <p className={`mt-1 text-right text-[11px] ${message.senderId === myId ? 'text-emerald-100' : 'text-slate-400'}`}>
                          {timeText(message.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                  <div ref={threadEndRef} />
                </div>
                <form onSubmit={send} className="flex gap-2 border-t border-slate-100 p-2.5 sm:p-3">
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder={c.placeholder}
                    maxLength={1000}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="shrink-0 rounded-xl bg-[#07865e] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#066c4d] disabled:opacity-50 sm:px-5"
                  >
                    {sending ? c.sending : c.send}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
