import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Package, Plus, Inbox, Truck, BarChart3, UserRound, LogOut,
  Compass, ClipboardCheck, Clock3, ShieldCheck, UsersRound, FileText, Activity, Menu, X,
} from 'lucide-react'
import { useAuth } from '../context/AppContext'
import { Logo, NotificationBell } from './Layout'

const donorNav = [
  { to: '/donor/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/donor/donations', label: 'My Donations', icon: Package },
  { to: '/donor/create', label: 'Create Donation', icon: Plus },
  { to: '/donor/requests', label: 'Donation Requests', icon: Inbox },
  { to: '/donor/pickups', label: 'Pickup Tracking', icon: Truck },
  { to: '/donor/impact', label: 'Impact Reports', icon: BarChart3 },
]
const recipientNav = [
  { to: '/recipient/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/explore', label: 'Explore Donations', icon: Compass },
  { to: '/recipient/requests', label: 'My Requests', icon: Inbox },
  { to: '/recipient/pickups', label: 'Confirmed Pickups', icon: Truck },
  { to: '/recipient/history', label: 'Pickup History', icon: Clock3 },
]
const adminNav = [
  { to: '/admin/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Manage Users', icon: UsersRound },
  { to: '/admin/verifications', label: 'Verifications', icon: ShieldCheck },
  { to: '/admin/donations', label: 'Donation Listings', icon: Package },
  { to: '/admin/requests', label: 'Requests', icon: Inbox },
  { to: '/admin/pickups', label: 'Pickup Monitor', icon: Truck },
  { to: '/admin/reports', label: 'Reports', icon: FileText },
]

export function DashboardLayout({ role }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const items = role === 'donor' ? donorNav : role === 'recipient' ? recipientNav : adminNav
  const all = [...items, { to: `/${role}/profile`, label: 'Profile', icon: UserRound }]

  const signOut = () => { logout(); navigate('/') }

  return (
    <>
      <header className="site-header">
        <div className="container navbar">
          <Logo />
          <div className="nav-actions">
            <button className="icon-btn mobile-toggle" type="button" aria-label="Toggle sidebar" onClick={() => setOpen(!open)}>{open ? <X size={19} /> : <Menu size={19} />}</button>
            <NotificationBell />
            <span className="desktop-only small muted">{user?.full_name}</span>
            <button className="btn btn-secondary btn-sm desktop-only" type="button" onClick={signOut}><LogOut size={15} /> Logout</button>
          </div>
        </div>
      </header>
      <div className="dash-layout">
        <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
          <div className="sidebar-label">Workspace</div>
          {all.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`} onClick={() => setOpen(false)}>
              <Icon size={17} strokeWidth={1.9} /> {label}
            </NavLink>
          ))}
          <button className="side-link" type="button" onClick={signOut}><LogOut size={17} /> Logout</button>
          <div className="sidebar-label">Shortcuts</div>
          <Link className="side-link" to="/impact"><Activity size={17} /> Impact dashboard</Link>
        </aside>
        <main className="dash-main"><Outlet /></main>
      </div>
    </>
  )
}

export function DashHead({ title, subtitle, action }) {
  return (
    <div className="dash-header between">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted" style={{ margin: 0 }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export { ClipboardCheck }
