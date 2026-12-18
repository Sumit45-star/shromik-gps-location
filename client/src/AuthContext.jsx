import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api, clearAccessToken, getAccessToken } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(getAccessToken()))
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const token = getAccessToken()
    if (!token) {
      setLoading(false)
      return undefined
    }

    api.auth.me()
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch((requestError) => {
        if (active) setUser(null)
        if (active && getAccessToken()) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    const handleExpired = () => {
      clearAccessToken()
      setUser(null)
    }
    window.addEventListener('shromik:auth-expired', handleExpired)
    return () => {
      active = false
      window.removeEventListener('shromik:auth-expired', handleExpired)
    }
  }, [])

  const value = useMemo(() => ({
    user,
    loading,
    error,
    async login(credentials) {
      const result = await api.auth.login(credentials)
      setUser(result.user)
      return result
    },
    async register(values) {
      return api.auth.register(values)
    },
    async logout() {
      try {
        await api.auth.logout()
      } finally {
        setUser(null)
      }
    },
    async updateProfile(values) {
      const result = await api.auth.updateProfile(values)
      setUser(result.user)
      return result.user
    },
  }), [user, loading, error])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
