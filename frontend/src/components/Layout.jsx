import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Bell, Leaf, LogOut, Menu, Sprout, X } from 'lucide-react'
import { useAuth } from '../context/AppContext'
import { formatDate } from '../api'

export function Logo({ light = false }) {
  return (
    <Link to="/" className="brand" style={light ? { color: '#FFFFFF' } : undefined}>
      <span className="brand-mark"><Sprout size={19} strokeWidth={2} /></span>
      ShareSphere
    </Link>
  )
}

export function NotificationBell() {
  const { notifications, unread, markRead, markAllRead, refreshNotifications } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    function close(event) {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  return (
    <div className="notify-wrap" ref={ref}>
      <button className="icon-btn" type="button" aria-label={`Notifications, ${unread} unread`} onClick={() => { setOpen(!open); refreshNotifications() }}>
        <Bell size={18} />
        {unread > 0 && <span className="badge">{unread}</span>}
      </button>
      {open && (
        <div className="notification-menu">
          <div className="between" style={{ marginBottom: 10 }}>
            <strong>Notifications</strong>
            {unread > 0 && <button className="btn btn-ghost btn-sm" type="button" onClick={markAllRead}>Mark all read</button>}
          </div>
          {notifications.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>You're all caught up.</p>
          ) : notifications.slice(0, 8).map((note) => (
            <div className="notif-item" key={note.id}>
              <span className={`notif-dot ${note.read_status ? 'read' : ''}`} />
              <div style={{ flex: 1 }}>
                <div>{note.message}</div>
                <div className="tiny muted">{formatDate(note.created_at)}</div>
              </div>
              {!note.read_status && <button className="btn btn-ghost btn-sm" type="button" onClick={() => markRead(note.id)}>Read</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const publicLinks = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore Donations' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/impact', label: 'Our Impact' },
]

export function SiteHeader() {
  const { user, logout } = useAuth()
  const [menu, setMenu] = useState(false)
  const navigate = useNavigate()

  const signOut = () => { logout(); setMenu(false); navigate('/') }

  return (
    <>
      <header className="site-header">
        <div className="container navbar">
          <Logo />
          <nav className="nav-links" aria-label="Main navigation">
            {publicLinks.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === '/'} className={({ isActive }) => isActive ? 'active' : ''}>{link.label}</NavLink>
            ))}
          </nav>
          <div className="nav-actions">
            {user ? (
              <>
                <span className="notify-wrap"><NotificationBell /></span>
                <Link className="btn btn-primary btn-sm desktop-only" to="/dashboard">Dashboard</Link>
                <button className="icon-btn desktop-only" type="button" onClick={signOut} aria-label="Log out"><LogOut size={17} /></button>
              </>
            ) : (
              <>
                <Link className="btn btn-ghost btn-sm desktop-only" to="/login">Login</Link>
                <Link className="btn btn-primary btn-sm" to="/register">Get Started</Link>
              </>
            )}
            <button className="icon-btn mobile-toggle" type="button" aria-label="Toggle menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
              {menu ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>
        {menu && (
          <div className="mobile-menu">
            {publicLinks.map((link) => <Link key={link.to} to={link.to} onClick={() => setMenu(false)}>{link.label}</Link>)}
            {user ? (
              <>
                <Link to="/dashboard" onClick={() => setMenu(false)}>Dashboard</Link>
                <button className="btn btn-ghost" type="button" onClick={signOut}>Log out</button>
              </>
            ) : (
              <Link to="/login" onClick={() => setMenu(false)}>Login</Link>
            )}
          </div>
        )}
      </header>
    </>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Logo light />
            <p style={{ marginTop: 16, maxWidth: 320 }}>Turning surplus into support. A transparent, community-led way to redistribute good food.</p>
            <div className="row" style={{ color: 'rgba(255,255,255,.6)', fontSize: '.8rem' }}><Leaf size={14} /> Built for communities, not waste.</div>
          </div>
          <div>
            <h4>Explore</h4>
            <Link to="/explore">Donations</Link>
            <Link to="/how-it-works">How it works</Link>
            <Link to="/impact">Our impact</Link>
            <Link to="/register">Join ShareSphere</Link>
          </div>
          <div>
            <h4>About</h4>
            <Link to="/about">About us</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/impact#methodology">Impact methodology</Link>
          </div>
          <div>
            <h4>Legal</h4>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <Link to="/login">Sign in</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} ShareSphere. Turning surplus into support.</span>
          <span>Demo platform · Sample content is labelled where shown.</span>
        </div>
      </div>
    </footer>
  )
}

export function PublicLayout() {
  return (
    <>
      <SiteHeader />
      <main><Outlet /></main>
      <Footer />
    </>
  )
}

export function RequireAuth({ roles, children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="container section"><Loading /></div>
  if (!user) return <NavigateToLogin />
  if (roles && !roles.includes(user.role)) return <div className="container section"><div className="empty-state"><h2>Access restricted</h2><p>This area is not available for your account type.</p><Link className="btn btn-primary" to="/dashboard">Back to dashboard</Link></div></div>
  return children
}

function NavigateToLogin() {
  const navigate = useNavigate()
  useEffect(() => { navigate('/login', { replace: true }) }, [navigate])
  return null
}

export function Loading({ label = 'Loading…' }) {
  return <div className="row muted" style={{ padding: '20px 0' }}><span className="spinner" style={{ borderTopColor: 'var(--forest)', borderColor: 'var(--sage)' }} /> {label}</div>
}
