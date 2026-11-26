import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, CheckCircle2, Compass, Inbox, MapPin, Package, Sparkles, Truck } from 'lucide-react'
import { api, formatDate } from '../api'
import { useAuth, useToast } from '../context/AppContext'
import { useApi } from '../useApi'
import { DashHead } from '../components/DashboardLayout'
import DonationCard from '../components/DonationCard'
import MapView from '../components/MapView'
import { ConfirmDialog, EmptyState, ErrorBanner, Modal, StatusTag } from '../components/UI'
import { Loading } from '../components/Layout'

export function RecipientOverview() {
  const { organization } = useAuth()
  const { data: requests } = useApi('/requests')
  const { data: pickups } = useApi('/pickups')
  const { data: matches, loading } = useApi('/donations/matches')
  const list = requests || []
  const pickupList = pickups || []

  return (
    <>
      <DashHead title="Welcome back" subtitle={organization?.organization_name || 'Your organization'} action={<Link className="btn btn-primary" to="/explore"><Compass size={16} /> Explore donations</Link>} />
      {organization?.verification_status !== 'verified' && <div className="form-alert"><strong>Verification in progress.</strong> Your organization can browse donations now. Requesting is enabled after an administrator approves your details.</div>}
      <div className="dash-grid">
        <div className="stat-card"><div className="stat-icon"><Inbox size={18} /></div><div className="stat-number">{list.length}</div><div className="stat-name">Requests submitted</div></div>
        <div className="stat-card"><div className="stat-icon"><CheckCircle2 size={18} /></div><div className="stat-number">{list.filter((r) => r.status === 'accepted').length}</div><div className="stat-name">Requests approved</div></div>
        <div className="stat-card"><div className="stat-icon"><Truck size={18} /></div><div className="stat-number">{pickupList.filter((p) => p.pickup_status !== 'completed').length}</div><div className="stat-name">Upcoming pickups</div></div>
        <div className="stat-card"><div className="stat-icon"><Package size={18} /></div><div className="stat-number">{pickupList.filter((p) => p.pickup_status === 'completed').length}</div><div className="stat-name">Completed pickups</div></div>
      </div>
      <div className="dash-panel" style={{ marginTop: 22 }}>
        <div className="dash-panel-head"><div><h3 style={{ margin: 0 }}>Recommended for you</h3><p className="small muted" style={{ margin: 0 }}>Rule-based matching using your saved categories, capacity and coordinates. Not AI.</p></div><Link className="btn btn-ghost btn-sm" to="/explore">Browse all <ArrowRight size={14} /></Link></div>
        {loading ? <Loading /> : matches?.length ? <div className="grid grid-3">{matches.slice(0, 3).map((item) => <div key={item.id}><div className="recommend-box"><Sparkles size={14} /> {item.explanation}</div><DonationCard item={item} /></div>)}</div> : <EmptyState title="No matches yet" message="Check the full donation listings for available surplus." />}
      </div>
      <div className="dash-panel" style={{ marginTop: 22 }}>
        <div className="dash-panel-head"><h3>Recent activity</h3><Link className="btn btn-ghost btn-sm" to="/recipient/requests">My requests <ArrowRight size={14} /></Link></div>
        {list.length ? list.slice(0, 6).map((r) => <div className="list-item" key={r.id}><div><strong>{r.title}</strong><div className="small muted">{formatDate(r.created_at)}</div></div><StatusTag status={r.effective_status} /></div>) : <p className="muted">No requests submitted yet.</p>}
      </div>
    </>
  )
}

export function MyRequests() {
  const { data, loading, error, reload } = useApi('/requests')
  const { show } = useToast()
  const { organization } = useAuth()
  const [filter, setFilter] = useState('all')
  const [schedule, setSchedule] = useState(null)
  const [value, setValue] = useState('')
  const [confirm, setConfirm] = useState(null)

  async function cancel(id) {
    try { const res = await api(`/requests/${id}`, { method: 'PATCH', body: { action: 'cancel' } }); show(res.message); setConfirm(null); reload() }
    catch (e) { show(e.message, 'error') }
  }
  async function saveSchedule(e) {
    e.preventDefault()
    try { const res = await api(`/requests/${schedule.id}/schedule`, { method: 'PATCH', body: { pickup_schedule: value } }); show(res.message); setSchedule(null); reload() }
    catch (err) { show(err.message, 'error') }
  }
  async function collected(id) {
    try { const res = await api(`/pickups/${id}/status`, { method: 'PATCH', body: { status: 'collected' } }); show(res.message); reload() }
    catch (e) { show(e.message, 'error') }
  }

  const rows = (data || []).filter((r) => filter === 'all' || r.status === filter || (filter === 'completed' && r.pickup_status === 'completed'))

  return (
    <>
      <DashHead title="My Requests" subtitle="Track each request from submission through to collection." action={<Link className="btn btn-primary" to="/explore"><Compass size={16} /> Find donations</Link>} />
      {organization?.verification_status !== 'verified' && <div className="form-alert">Your organization is not verified yet, so new requests are disabled.</div>}
      <div className="row wrap" style={{ marginBottom: 16 }}>{['all', 'pending', 'accepted', 'rejected', 'cancelled', 'completed'].map((s) => <button key={s} className={`btn ${filter === s ? 'btn-primary' : 'btn-secondary'} btn-sm`} type="button" onClick={() => setFilter(s)}>{s.charAt(0).toUpperCase() + s.slice(1)}</button>)}</div>
      <ErrorBanner message={error} />
      {loading ? <Loading /> : rows.length ? <div className="grid grid-2">{rows.map((r) => (
        <div className="dash-panel" key={r.id}>
          <div className="between" style={{ marginBottom: 12 }}><div><h3 style={{ margin: 0 }}>{r.title}</h3><div className="small muted">From {r.donor_organization || r.donor_name}</div></div><StatusTag status={r.effective_status} /></div>
          <div className="detail-facts" style={{ margin: '12px 0' }}>
            <div className="fact"><span>Requested</span><strong>{r.requested_quantity} {r.unit}</strong></div>
            <div className="fact"><span>Preferred pickup</span><strong>{formatDate(r.pickup_preference)}</strong></div>
            <div className="fact"><span>Confirmed schedule</span><strong>{formatDate(r.pickup_schedule)}</strong></div>
            <div className="fact"><span>Donor contact</span><strong>{r.donor_email}</strong></div>
          </div>
          <div className="small muted"><MapPin size={14} /> {r.pickup_address}</div>
          <div className="dash-actions" style={{ marginTop: 14 }}>
            <Link className="btn btn-ghost btn-sm" to={`/donations/${r.donation_id}`}>View donation</Link>
            {r.status === 'pending' && <button className="btn btn-danger btn-sm" type="button" onClick={() => setConfirm(r.id)}>Cancel request</button>}
            {r.status === 'accepted' && r.pickup_status !== 'completed' && <>
              <button className="btn btn-secondary btn-sm" type="button" onClick={() => { setSchedule(r); setValue(r.pickup_schedule?.slice(0, 16) || '') }}><CalendarClock size={14} /> Suggest pickup time</button>
              {['pickup_confirmed', 'ready_for_pickup'].includes(r.pickup_status) && <button className="btn btn-primary btn-sm" type="button" onClick={() => collected(r.pickup_id)}>Mark collected</button>}
            </>}
            {r.pickup_status === 'completed' && <span className="tag tag-success"><CheckCircle2 size={13} /> Completed</span>}
          </div>
        </div>
      ))}</div> : <div className="card"><EmptyState title="No requests in this view" message="Browse available donations and submit a request." action={<Link className="btn btn-primary" to="/explore">Explore donations</Link>} /></div>}
      {confirm && <ConfirmDialog title="Cancel this request?" message="The donor will be notified. No available quantity is restored because quantity is committed only on acceptance." confirmLabel="Cancel request" danger onClose={() => setConfirm(null)} onConfirm={() => cancel(confirm)} />}
      {schedule && <Modal title="Suggest a pickup time" onClose={() => setSchedule(null)}><form onSubmit={saveSchedule}><div className="field"><label>Pickup date and time</label><input type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)} required /></div><button className="btn btn-primary btn-block" type="submit" style={{ marginTop: 14 }}>Send suggestion</button></form></Modal>}
    </>
  )
}

export function RecipientPickups() {
  const { data, loading, error, reload } = useApi('/pickups')
  const { show } = useToast()
  const upcoming = (data || []).filter((p) => p.pickup_status !== 'completed')
  async function update(id, status) {
    try { const res = await api(`/pickups/${id}/status`, { method: 'PATCH', body: { status } }); show(res.message); reload() }
    catch (e) { show(e.message, 'error') }
  }
  return (
    <>
      <DashHead title="Confirmed Pickups" subtitle="Pickup coordination with donors. No live GPS tracking is used." />
      <ErrorBanner message={error} />
      {loading ? <Loading /> : upcoming.length ? <div className="grid grid-2">{upcoming.map((p) => (
        <div className="dash-panel" key={p.id}>
          <div className="between" style={{ marginBottom: 10 }}><h3 style={{ margin: 0 }}>{p.title}</h3><StatusTag status={p.pickup_status} /></div>
          <div className="detail-facts">
            <div className="fact"><span>Schedule</span><strong>{formatDate(p.pickup_schedule)}</strong></div>
            <div className="fact"><span>Quantity</span><strong>{p.requested_quantity} {p.unit}</strong></div>
            <div className="fact"><span>Donor</span><strong>{p.donor_name}</strong></div>
            <div className="fact"><span>Contact</span><strong>{p.donor_email}</strong></div>
          </div>
          <p className="small muted"><MapPin size={14} /> {p.pickup_address}</p>
          <div className="dash-actions" style={{ marginTop: 12 }}>
            {['pickup_pending', 'ready_for_pickup'].includes(p.pickup_status) && <button className="btn btn-secondary btn-sm" type="button" onClick={() => update(p.pickup_id, 'pickup_confirmed')}>Confirm pickup time</button>}
            {['pickup_confirmed', 'ready_for_pickup'].includes(p.pickup_status) && <button className="btn btn-primary btn-sm" type="button" onClick={() => update(p.pickup_id, 'collected')}>Mark collected</button>}
          </div>
          {p.latitude && p.recipient_lat && <MapView className="map-small" markers={[{ lat: p.latitude, lon: p.longitude, label: 'Pickup point', color: '#245C45' }, { lat: p.recipient_lat, lon: p.recipient_lon, label: 'Your organization', color: '#E9A15B' }]} />}
        </div>
      ))}</div> : <div className="card"><EmptyState title="No upcoming pickups" message="Once a donor accepts your request, the pickup appears here." /></div>}
    </>
  )
}

export function RecipientHistory() {
  const { data, loading } = useApi('/pickups')
  const rows = (data || []).filter((p) => p.pickup_status === 'completed')
  return (
    <>
      <DashHead title="Pickup History" subtitle="Completed collections and records." />
      {loading ? <Loading /> : rows.length ? <div className="dash-panel"><div className="table-wrap"><table><thead><tr><th>Donation</th><th>Collected</th><th>Quantity</th><th>Donor</th><th>Status</th></tr></thead><tbody>{rows.map((p) => <tr key={p.id}><td><strong>{p.title}</strong></td><td>{formatDate(p.completed_at || p.pickup_schedule)}</td><td>{p.requested_quantity} {p.unit}</td><td>{p.donor_name}</td><td><StatusTag status="completed" /></td></tr>)}</tbody></table></div></div> : <div className="card"><EmptyState title="No completed pickups yet" message="Your collection history will appear here." /></div>}
    </>
  )
}
