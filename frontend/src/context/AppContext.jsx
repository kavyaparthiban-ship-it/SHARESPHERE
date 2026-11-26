import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken } from '../api'

const ToastContext = createContext(null)
const AuthContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const show = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random()
    setToasts((list) => [...list, { id, message, type }])
    setTimeout(() => dismiss(id), 5000)
  }, [dismiss])

  return (
    <ToastContext.Provider value={{ toasts, show, dismiss }}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.type}`}>
            <span>{toast.message}</span>
            <button type="button" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification">×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [organization, setOrganization] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notifications, setNotifications] = useState([])
  const [unread, setUnread] = useState(0)

  const refreshNotifications = useCallback(async () => {
    if (!getToken()) return
    try {
      const res = await api('/notifications')
      setNotifications(res.data)
      setUnread(res.unread)
    } catch { /* silent refresh */ }
  }, [])

  useEffect(() => {
    let active = true
    async function load() {
      if (!getToken()) { setLoading(false); return }
      try {
        const res = await api('/auth/me')
        if (active) {
          setUser(res.data.user)
          setOrganization(res.data.organization)
        }
        await refreshNotifications()
      } catch {
        setToken(null)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [refreshNotifications])

  const login = useCallback(async (email, password) => {
    const res = await api('/auth/login', { method: 'POST', body: { email, password } })
    setToken(res.data.token)
    setUser(res.data.user)
    setOrganization(res.data.organization)
    await refreshNotifications()
    return res.data.user
  }, [refreshNotifications])

  const register = useCallback(async (data) => {
    const res = await api('/auth/register', { method: 'POST', body: data })
    setToken(res.data.token)
    setUser(res.data.user)
    setOrganization(res.data.organization)
    await refreshNotifications()
    return res.data.user
  }, [refreshNotifications])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    setOrganization(null)
    setNotifications([])
    setUnread(0)
  }, [])

  const reloadProfile = useCallback(async () => {
    const res = await api('/profile')
    setUser(res.data.user)
    setOrganization(res.data.organization)
  }, [])

  const markRead = useCallback(async (id) => {
    await api(`/notifications/${id}`, { method: 'PATCH' })
    await refreshNotifications()
  }, [refreshNotifications])

  const markAllRead = useCallback(async () => {
    await api('/notifications/read-all', { method: 'POST' })
    await refreshNotifications()
  }, [refreshNotifications])

  const value = useMemo(() => ({
    user, organization, loading, login, register, logout, reloadProfile,
    notifications, unread, refreshNotifications, markRead, markAllRead,
  }), [user, organization, loading, login, register, logout, reloadProfile,
    notifications, unread, refreshNotifications, markRead, markAllRead])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
export const useToast = () => useContext(ToastContext)
