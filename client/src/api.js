const API_BASE_URL = `${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '')}`
const TOKEN_KEY = 'shromik.accessToken'
// Socket.IO connects to the API origin (the /api suffix is REST-only).
export const SOCKET_URL = API_BASE_URL.replace(/\/api$/, '')

export const getAccessToken = () => window.localStorage.getItem(TOKEN_KEY)
export const setAccessToken = (token) => window.localStorage.setItem(TOKEN_KEY, token)
export const clearAccessToken = () => window.localStorage.removeItem(TOKEN_KEY)

const request = async (path, options = {}) => {
  const headers = new Headers(options.headers || {})
  const token = getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new Error('Unable to connect to the Shromik service. Check your connection and try again.')
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error('The server returned an invalid response.')
  }

  if (!response.ok || payload.success === false) {
    if (response.status === 401 && token) {
      clearAccessToken()
      window.dispatchEvent(new Event('shromik:auth-expired'))
    }
    throw new Error(payload.message || `Request failed (${response.status})`)
  }
  return payload
}

const queryString = (params) => {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) query.set(key, value)
  })
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
}

export const api = {
  auth: {
    register: (body) => request('/auth/register', { method: 'POST', body }),
    async login(body) {
      const result = await request('/auth/login', { method: 'POST', body })
      setAccessToken(result.token)
      return result
    },
    me: () => request('/auth/me'),
    updateProfile: (body) => request('/auth/profile', { method: 'PATCH', body }),
    changePassword: (body) => request('/auth/password', { method: 'PATCH', body }),
    logout: async () => {
      try {
        await request('/auth/logout', { method: 'POST', body: {} })
      } finally {
        clearAccessToken()
      }
    },
  },
  workers: {
    list: (params) => request(`/workers${queryString(params)}`),
    geocode: (query) => request(`/workers/geocode${queryString({ q: query })}`),
    get: (id) => request(`/workers/${encodeURIComponent(id)}`),
    profile: () => request('/workers/me/profile'),
    updateProfile: (body) => request('/workers/me/profile', { method: 'PUT', body }),
    reviews: (id) => request(`/workers/${encodeURIComponent(id)}/reviews`),
  },
  bookings: {
    create: (body) => request('/bookings', { method: 'POST', body }),
    mine: () => request('/bookings/mine'),
    updateStatus: (id, status) =>
      request(`/bookings/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { status } }),
  },
  reviews: {
    create: (body) => request('/reviews', { method: 'POST', body }),
  },
  messages: {
    conversations: () => request('/messages/conversations'),
    unreadCount: () => request('/messages/unread-count'),
    history: (bookingId) =>
      request(`/messages/conversations/${encodeURIComponent(bookingId)}/messages`),
    send: (bookingId, body) =>
      request(`/messages/conversations/${encodeURIComponent(bookingId)}/messages`, {
        method: 'POST',
        body: { body },
      }),
    markRead: (bookingId) =>
      request(`/messages/conversations/${encodeURIComponent(bookingId)}/read`, {
        method: 'POST',
        body: {},
      }),
  },
  agent: {
    profile: () => request('/agents/profile'),
    createProfile: (body) => request('/agents/profile', { method: 'POST', body }),
    workers: () => request('/agents/workers'),
    createWorker: (body) => request('/agents/workers', { method: 'POST', body }),
    updateWorker: (id, body) => request(`/agents/workers/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  },
  admin: {
    stats: () => request('/admin/stats'),
    users: (params = {}) => request(`/admin/users${queryString(params)}`),
    updateUserStatus: (id, body) => request(`/admin/users/${encodeURIComponent(id)}/status`, { method: 'PATCH', body }),
    agents: (params = {}) => request(`/admin/agents${queryString(params)}`),
    approveAgent: (id, isApproved) => request(`/admin/agents/${encodeURIComponent(id)}/approval`, { method: 'PATCH', body: { isApproved } }),
    workers: () => request('/admin/workers'),
    updateWorkerVerification: (id, isVerified) => request(`/admin/workers/${encodeURIComponent(id)}/verification`, { method: 'PATCH', body: { isVerified } }),
    updateWorkerStatus: (id, isActive) => request(`/admin/workers/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: { isActive } }),
    bookings: (params = {}) => request(`/admin/bookings${queryString(params)}`),
    pendingReviews: () => request('/admin/reviews/pending'),
    moderateReview: (id, status) => request(`/admin/reviews/${encodeURIComponent(id)}/moderation`, { method: 'PATCH', body: { status } }),
  },
  catalog: {
    categories: () => request('/categories'),
    locations: () => request('/locations'),
  },
}
