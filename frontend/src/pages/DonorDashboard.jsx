import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight, BellRing, CalendarClock, CheckCircle2, Clock3, Eye, Handshake,
  ImagePlus, MapPin, Package, PackageCheck, Plus, Recycle, Send, Truck,
} from 'lucide-react'
import { api, formatDate } from '../api'
import { useAuth, useToast } from '../context/AppContext'
import { useApi } from '../useApi'
import { DashHead } from '../components/DashboardLayout'
import MapView from '../components/MapView'
import Chart, { palette } from '../components/Chart'
import { ConfirmDialog, EmptyState, ErrorBanner, Modal, StatusTag } from '../components/UI'
import { Loading } from '../components/Layout'

const categories = ['Cooked Meals', 'Fruits', 'Vegetables', 'Bakery', 'Packaged Food', 'Dairy', 'Other']
const units = ['kg', 'meals', 'packets', 'boxes']
const foodTypes = ['vegetarian', 'non-vegetarian', 'vegan']
const todayLocal = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}

export function DonorOverview() {
  const { user, organization } = useAuth()
  const { data: donations, loading, reload } = useApi('/donations?mine=1&per_page=100')
  const { data: requests } = useApi('/requests')
  const { data: pickups } = useApi('/pickups')
  const { show } = useToast()

  if (loading) return <Loading />
  const list = donations || []
  const active = list.filter((d) => d.status === 'available').length
  const completed = list.filter((d) => d.status === 'completed')
  const claimed = (requests || []).filter((r) => r.status === 'accepted').length
  const saved = completed.reduce((sum, d) => sum + Number(d.quantity || 0), 0)
  const recent = [
    ...(requests || []).slice(0, 5).map((r) => ({ id: r.id, label: `Request for ${r.title}`, date: r.created_at, kind: 'request' })),
    ...list.slice(0, 5).map((d) => ({ id: d.id, label: `Donation listed: ${d.title}`, date: d.created_at, kind: 'donation' })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6)

  return (
    <>
      <DashHead title={`Good morning, ${user?.full_name.split(' ')[0]}.`} subtitle={`${organization?.organization_name || 'Your kitchen'} · ${organization?.address || 'Add your address in profile'}`} action={<Link className="btn btn-primary" to="/donor/create"><Plus size={16} /> Create donation</Link>} />
      <div className="dash-grid">
        {[
          { label: 'Active Donations', value: active, icon: Package },
          { label: 'Donations Claimed', value: claimed, icon: Handshake },
          { label: 'Completed Donations', value: completed.length, icon: PackageCheck },
          { label: 'Estimated Food Saved', value: `${saved.toLocaleString()} units`, icon: Recycle },
        ].map((card) => <div className="stat-card" key={card.label}><div className="stat-icon"><card.icon size={19} /></div><div className="stat-number">{card.value}</div><div className="stat-name">{card.label}</div></div>)}
      </div>
      <div className="grid grid-2" style={{ marginTop: 22 }}>
        <div className="dash-panel">
          <div className="dash-panel-head"><h3>Recent activity</h3><Link className="btn btn-ghost btn-sm" to="/donor/donations">View all <ArrowRight size={14} /></Link></div>
          {recent.length ? recent.map((item) => <div className="list-item" key={`${item.kind}-${item.id}`}><div><strong>{item.label}</strong><div className="small muted">{formatDate(item.date)}</div></div><StatusTag status={item.kind} /></div>) : <EmptyState title="No activity yet" message="Create your first donation to get started." />}
        </div>
        <div className="dash-panel">
          <div className="dash-panel-head"><h3>Quick actions</h3></div>
          <div className="grid grid-2" style={{ gap: 12 }}>
            {[
              { to: '/donor/create', label: 'List new surplus', icon: Plus },
              { to: '/donor/requests', label: 'Review requests', icon: Send },
              { to: '/donor/pickups', label: 'Track pickups', icon: Truck },
              { to: '/donor/impact', label: 'View impact', icon: Recycle },
            ].map((a) => <Link className="btn btn-secondary" to={a.to} key={a.to} style={{ justifyContent: 'flex-start' }}><a.icon size={16} /> {a.label}</Link>)}
          </div>
          <div className="dash-panel-head" style={{ marginTop: 24 }}><h3>Upcoming pickups</h3></div>
          {(pickups || []).filter((p) => p.pickup_status !== 'completed').slice(0, 4).map((p) => (
            <div className="list-item" key={p.id}><div><strong>{p.title}</strong><div className="small muted">{formatDate(p.pickup_schedule)}</div></div><StatusTag status={p.pickup_status} /></div>
          ))}
          {(pickups || []).filter((p) => p.pickup_status !== 'completed').length === 0 && <p className="muted small">No upcoming pickups.</p>}
        </div>
      </div>
      <div className="dash-panel" style={{ marginTop: 22 }}>
        <div className="dash-panel-head"><h3>Your donations</h3><Link className="btn btn-ghost btn-sm" to="/donor/donations">Manage all <ArrowRight size={14} /></Link></div>
        <div className="table-wrap"><table><thead><tr><th>Donation</th><th>Quantity</th><th>Deadline</th><th>Status</th><th></th></tr></thead><tbody>
          {list.slice(0, 6).map((d) => <tr key={d.id}><td><strong>{d.title}</strong></td><td>{d.remaining_quantity} {d.unit}</td><td>{formatDate(d.pickup_deadline)}</td><td><StatusTag status={d.status} /></td><td><Link className="btn btn-ghost btn-sm" to={`/donations/${d.id}`}><Eye size={14} /> View</Link></td></tr>)}
        </tbody></table></div>
        {!list.length && <EmptyState title="No donations listed" message="Publish surplus food so organizations can request it." action={<Link className="btn btn-primary" to="/donor/create">Create donation</Link>} />}
      </div>
      <button className="btn btn-ghost btn-sm" type="button" onClick={reload} style={{ marginTop: 14 }}>Refresh data</button>
    </>
  )
}

export function MyDonations() {
  const { data, loading, error, reload } = useApi('/donations?mine=1&per_page=100')
  const { show } = useToast()
  const [editing, setEditing] = useState(null)
  const [filter, setFilter] = useState('all')

  async function setStatus(id, status) {
    try { await api(`/donations/${id}/status`, { method: 'PATCH', body: { status } }); show(`Donation marked ${status}.`); reload() }
    catch (e) { show(e.message, 'error') }
  }

  const rows = (data || []).filter((d) => filter === 'all' || d.status === filter)

  return (
    <>
      <DashHead title="My Donations" subtitle="Manage your listings, availability and pickup information." action={<Link className="btn btn-primary" to="/donor/create"><Plus size={16} /> New donation</Link>} />
      <div className="row wrap" style={{ marginBottom: 16 }}>
        {['all', 'available', 'unavailable', 'completed'].map((s) => <button key={s} className={`btn ${filter === s ? 'btn-primary' : 'btn-secondary'} btn-sm`} type="button" onClick={() => setFilter(s)}>{s.charAt(0).toUpperCase() + s.slice(1)}</button>)}
      </div>
      <ErrorBanner message={error} />
      {loading ? <Loading /> : rows.length ? (
        <div className="dash-panel"><div className="table-wrap"><table><thead><tr><th>Listing</th><th>Category</th><th>Quantity</th><th>Deadline</th><th>Requests</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {rows.map((d) => <tr key={d.id}>
            <td><strong>{d.title}</strong><div className="tiny muted">{d.address}</div></td>
            <td>{d.category}</td><td>{d.remaining_quantity} / {d.quantity} {d.unit}</td>
            <td>{formatDate(d.pickup_deadline)}</td><td>{d.request_count}</td>
            <td><StatusTag status={d.status} /></td>
            <td><div className="dash-actions"><Link className="btn btn-ghost btn-sm" to={`/donations/${d.id}`}><Eye size={14} /></Link><button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditing(d)}>Edit</button>{d.status === 'available' ? <button className="btn btn-ghost btn-sm" type="button" onClick={() => setStatus(d.id, 'unavailable')}>Pause</button> : d.status === 'unavailable' ? <button className="btn btn-ghost btn-sm" type="button" onClick={() => setStatus(d.id, 'available')}>Resume</button> : null}</div></td>
          </tr>)}
        </tbody></table></div></div>
      ) : <div className="card"><EmptyState title="No listings in this view" message="Create a donation or change the status filter." action={<Link className="btn btn-primary" to="/donor/create">Create donation</Link>} /></div>}
      {editing && <EditDonation item={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </>
  )
}

function EditDonation({ item, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: item.title, description: item.description, quantity: item.quantity,
    pickup_deadline: item.pickup_deadline?.slice(0, 16), address: item.address,
    storage_details: item.storage_details || '', allergen_details: item.allergen_details || '',
    pickup_instructions: item.pickup_instructions || '', latitude: item.latitude || '', longitude: item.longitude || '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  async function save(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try { await api(`/donations/${item.id}`, { method: 'PUT', body: form }); onSaved() }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <Modal title="Edit donation" onClose={onClose}>
      <form onSubmit={save}>
        <ErrorBanner message={error} />
        <div className="field"><label>Title</label><input value={form.title} onChange={set('title')} required /></div>
        <div className="field"><label>Description</label><textarea value={form.description} onChange={set('description')} required /></div>
        <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
          <div className="field"><label>Quantity</label><input type="number" min="1" step="any" value={form.quantity} onChange={set('quantity')} required /></div>
          <div className="field"><label>Pickup deadline</label><input type="datetime-local" value={form.pickup_deadline} onChange={set('pickup_deadline')} required /></div>
        </div>
        <div className="field"><label>Pickup address</label><input value={form.address} onChange={set('address')} required /></div>
        <div className="field"><label>Storage details</label><textarea value={form.storage_details} onChange={set('storage_details')} /></div>
        <div className="field"><label>Allergen details</label><input value={form.allergen_details} onChange={set('allergen_details')} /></div>
        <div className="field"><label>Pickup instructions</label><textarea value={form.pickup_instructions} onChange={set('pickup_instructions')} /></div>
        <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Modal>
  )
}

export function CreateDonation() {
  const { user, organization } = useAuth()
  const { show } = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    title: '', description: '', category: '', quantity: '', unit: 'kg', food_type: 'vegetarian',
    allergen_details: '', storage_details: '', preparation_time: '', best_before: '',
    pickup_deadline: '', address: organization?.address || '', latitude: organization?.latitude || '', longitude: organization?.longitude || '',
    pickup_instructions: '', contact_name: user?.full_name || '', contact_phone: user?.phone || '', contact_email: user?.email || '',
  })
  const [images, setImages] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  function pickImages(e) {
    const files = Array.from(e.target.files || []).slice(0, 4)
    if (files.some((f) => f.size > 5 * 1024 * 1024)) { show('Each image must be smaller than 5 MB.', 'error'); return }
    setImages(files)
  }

  async function submit(e) {
    e.preventDefault(); setError('')
    if (Number(form.quantity) <= 0) { setError('Quantity must be greater than zero.'); return }
    setBusy(true)
    const data = new FormData()
    Object.entries(form).forEach(([key, value]) => { if (value !== '') data.append(key, value) })
    images.forEach((file) => data.append('images', file))
    try {
      const res = await api('/donations', { method: 'POST', form: data })
      show(res.message)
      navigate('/donor/donations')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <>
      <DashHead title="Create a donation" subtitle="List only food that is safe, properly stored and within applicable guidelines." />
      <form onSubmit={submit} className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)', gap: 24 }}>
        <div className="dash-panel">
          <h3>Donation details</h3>
          <ErrorBanner message={error} />
          <div className="field"><label>Title</label><input value={form.title} onChange={set('title')} placeholder="e.g. Fresh vegetable surplus" required /></div>
          <div className="field"><label>Category</label><select value={form.category} onChange={set('category')} required><option value="">Select a category…</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></div>
          <div className="field"><label>Description</label><textarea value={form.description} onChange={set('description')} placeholder="What is included? How was it stored?" required /></div>
          <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
            <div className="field"><label>Quantity</label><input type="number" min="0.01" step="any" value={form.quantity} onChange={set('quantity')} required /></div>
            <div className="field"><label>Unit</label><select value={form.unit} onChange={set('unit')}>{units.map((u) => <option key={u}>{u}</option>)}</select></div>
          </div>
          <div className="field"><label>Food type</label><select value={form.food_type} onChange={set('food_type')}>{foodTypes.map((t) => <option key={t}>{t}</option>)}</select></div>
          <div className="field"><label>Allergen information</label><input value={form.allergen_details} onChange={set('allergen_details')} placeholder="e.g. Contains wheat and dairy, or 'None known'" /></div>
          <div className="field"><label>Storage details</label><textarea value={form.storage_details} onChange={set('storage_details')} placeholder="e.g. Refrigerated at 4°C" /></div>
          <div className="field"><label>Preparation or packaging time</label><input value={form.preparation_time} onChange={set('preparation_time')} placeholder="e.g. Packed this morning" /></div>
          <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
            <div className="field"><label>Best-before date/time</label><input type="datetime-local" value={form.best_before} onChange={set('best_before')} /></div>
            <div className="field"><label>Pickup deadline *</label><input type="datetime-local" value={form.pickup_deadline} onChange={set('pickup_deadline')} required /></div>
          </div>
          <div className="form-alert"><strong>Food safety reminder</strong><div>Only list food that is safe to donate, properly stored and within applicable food-safety guidelines. ShareSphere does not certify food safety.</div></div>
        </div>
        <div>
          <div className="dash-panel">
            <h3>Pickup & contact</h3>
            <div className="field"><label>Pickup address</label><input value={form.address} onChange={set('address')} required /></div>
            <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
              <div className="field"><label>Latitude</label><input type="number" step="any" value={form.latitude} onChange={set('latitude')} /></div>
              <div className="field"><label>Longitude</label><input type="number" step="any" value={form.longitude} onChange={set('longitude')} /></div>
            </div>
            <p className="field-hint">Coordinates are optional. Distances and maps use only what you provide.</p>
            <div className="field" style={{ marginTop: 14 }}><label>Pickup instructions</label><textarea value={form.pickup_instructions} onChange={set('pickup_instructions')} placeholder="Where to go, who to ask for, loading notes" /></div>
            <div className="field"><label>Contact name</label><input value={form.contact_name} onChange={set('contact_name')} /></div>
            <div className="field"><label>Contact phone</label><input value={form.contact_phone} onChange={set('contact_phone')} /></div>
            <div className="field"><label>Contact email</label><input type="email" value={form.contact_email} onChange={set('contact_email')} /></div>
          </div>
          <div className="dash-panel" style={{ marginTop: 20 }}>
            <h3>Images</h3>
            <label className="btn btn-secondary btn-block" htmlFor="images"><ImagePlus size={16} /> Choose images (up to 4)</label>
            <input id="images" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pickImages} style={{ marginTop: 10, fontSize: '.8rem' }} />
            <div className="row wrap" style={{ marginTop: 14 }}>
              {images.length ? images.map((file) => <img key={file.name} src={URL.createObjectURL(file)} alt={file.name} style={{ width: 76, height: 66, objectFit: 'cover', borderRadius: 8 }} />) : <p className="small muted" style={{ margin: 0 }}>A category image will be used if you don't upload one.</p>}
            </div>
          </div>
          <button className="btn btn-primary btn-block" type="submit" disabled={busy} style={{ marginTop: 20 }}>{busy ? 'Publishing…' : 'Publish donation'}</button>
        </div>
      </form>
    </>
  )
}

export function DonationRequests() {
  const { data, loading, error, reload } = useApi('/requests')
  const { show } = useToast()
  const { user } = useAuth()
  const [filter, setFilter] = useState('all')
  const [schedule, setSchedule] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [scheduleValue, setScheduleValue] = useState(todayLocal())

  async function action(id, act, label) {
    try { const res = await api(`/requests/${id}`, { method: 'PATCH', body: { action: act } }); show(res.message); reload() }
    catch (e) { show(e.message, 'error') }
    if (label) setConfirm(null)
  }

  async function confirmSchedule(e) {
    e.preventDefault()
    try { const res = await api(`/requests/${schedule.id}/schedule`, { method: 'PATCH', body: { pickup_schedule: scheduleValue } }); show(res.message); setSchedule(null); reload() }
    catch (err) { show(err.message, 'error') }
  }

  async function pickupAction(id, status) {
    try { const res = await api(`/pickups/${id}/status`, { method: 'PATCH', body: { status } }); show(res.message); reload() }
    catch (e) { show(e.message, 'error') }
  }

  const rows = (data || []).filter((r) => filter === 'all' || r.status === filter || (filter === 'scheduled' && r.pickup_status === 'pickup_confirmed'))
  const mine = (r) => user?.role === 'admin' || r.donor_id === user?.id

  return (
    <>
      <DashHead title="Donation Requests" subtitle="Review organizations, accept requests and coordinate handovers." />
      <div className="row wrap" style={{ marginBottom: 16 }}>{['all', 'pending', 'accepted', 'rejected', 'scheduled'].map((s) => <button key={s} className={`btn ${filter === s ? 'btn-primary' : 'btn-secondary'} btn-sm`} type="button" onClick={() => setFilter(s)}>{s.charAt(0).toUpperCase() + s.slice(1)}</button>)}</div>
      <ErrorBanner message={error} />
      {loading ? <Loading /> : rows.length ? <div className="grid grid-2">{rows.filter(mine).map((r) => (
        <div className="dash-panel" key={r.id}>
          <div className="between" style={{ marginBottom: 12 }}><div><h3 style={{ margin: 0 }}>{r.title}</h3><div className="small muted">{r.recipient_org || r.recipient_name}</div></div><StatusTag status={r.effective_status} /></div>
          <div className="detail-facts" style={{ margin: '12px 0' }}>
            <div className="fact"><span>Requested</span><strong>{r.requested_quantity} {r.unit}</strong></div>
            <div className="fact"><span>Preferred pickup</span><strong>{formatDate(r.pickup_preference)}</strong></div>
            <div className="fact"><span>Organization</span><strong>{r.recipient_org || '—'}</strong></div>
            <div className="fact"><span>Contact</span><strong>{r.recipient_email}</strong></div>
          </div>
          {r.message && <p className="small muted">“{r.message}”</p>}
          <div className="dash-actions" style={{ marginTop: 14 }}>
            {r.status === 'pending' && <><button className="btn btn-primary btn-sm" type="button" onClick={() => action(r.id, 'accept')}>Accept</button><button className="btn btn-danger btn-sm" type="button" onClick={() => setConfirm({ id: r.id, action: 'reject' })}>Reject</button></>}
            {r.status === 'accepted' && <>
              <button className="btn btn-secondary btn-sm" type="button" onClick={() => { setSchedule(r); setScheduleValue(r.pickup_schedule?.slice(0, 16) || todayLocal()) }}><CalendarClock size={14} /> Confirm schedule</button>
              {r.pickup_status === 'pickup_confirmed' && <button className="btn btn-secondary btn-sm" type="button" onClick={() => pickupAction(r.pickup_id, 'ready_for_pickup')}>Ready for pickup</button>}
              {['pickup_confirmed', 'ready_for_pickup'].includes(r.pickup_status) && <button className="btn btn-primary btn-sm" type="button" onClick={() => pickupAction(r.pickup_id, 'collected')}>Handed over</button>}
              {r.pickup_status === 'collected' && <button className="btn btn-primary btn-sm" type="button" onClick={() => pickupAction(r.pickup_id, 'completed')}>Complete</button>}
            </>}
            <Link className="btn btn-ghost btn-sm" to={`/donations/${r.donation_id}`}>View donation</Link>
          </div>
        </div>
      ))}</div> : <div className="card"><EmptyState title="No requests here" message="When organizations request your donations, they will appear here." /></div>}
      {confirm && <ConfirmDialog title="Reject this request?" message="The organization will be notified that the request was not accepted." confirmLabel="Reject request" danger onClose={() => setConfirm(null)} onConfirm={() => action(confirm.id, 'reject', true)} />}
      {schedule && <Modal title="Confirm pickup schedule" onClose={() => setSchedule(null)}><form onSubmit={confirmSchedule}><div className="field"><label>Pickup date and time</label><input type="datetime-local" value={scheduleValue} onChange={(e) => setScheduleValue(e.target.value)} required /></div><p className="small muted">Both donor and recipient will be notified.</p><button className="btn btn-primary btn-block" type="submit" style={{ marginTop: 16 }}>Confirm pickup</button></form></Modal>}
    </>
  )
}

export function DonorPickups() {
  const { data, loading, error, reload } = useApi('/pickups')
  const { show } = useToast()
  async function update(id, status) {
    try { const res = await api(`/pickups/${id}/status`, { method: 'PATCH', body: { status } }); show(res.message); reload() }
    catch (e) { show(e.message, 'error') }
  }
  async function remind(id) {
    try { const res = await api(`/pickups/${id}/remind`, { method: 'POST' }); show(res.message) }
    catch (e) { show(e.message, 'error') }
  }
  return (
    <>
      <DashHead title="Pickup Tracking" subtitle="Coordinate collection. Status changes are explicit — this is not real-time delivery tracking." />
      <ErrorBanner message={error} />
      {loading ? <Loading /> : data?.length ? <div className="grid grid-2">{data.map((p) => (
        <div className="dash-panel" key={p.id}>
          <div className="between" style={{ marginBottom: 12 }}><h3 style={{ margin: 0 }}>{p.title}</h3><StatusTag status={p.pickup_status} /></div>
          <div className="detail-facts">
            <div className="fact"><span>Schedule</span><strong>{formatDate(p.pickup_schedule)}</strong></div>
            <div className="fact"><span>Recipient</span><strong>{p.recipient_org}</strong></div>
            <div className="fact"><span>Quantity</span><strong>{p.requested_quantity} {p.unit}</strong></div>
            <div className="fact"><span>Contact</span><strong>{p.recipient_email}</strong></div>
          </div>
          <div className="small muted"><MapPin size={14} /> {p.pickup_address}</div>
          {p.pickup_instructions && <p className="small muted" style={{ marginTop: 8 }}>{p.pickup_instructions}</p>}
          <div className="dash-actions" style={{ marginTop: 14 }}>
            <button className="btn btn-secondary btn-sm" type="button" onClick={() => remind(p.pickup_id)}><BellRing size={14} /> Remind</button>
            {p.pickup_status === 'pickup_confirmed' && <button className="btn btn-primary btn-sm" type="button" onClick={() => update(p.pickup_id, 'ready_for_pickup')}>Ready for pickup</button>}
            {['pickup_confirmed', 'ready_for_pickup'].includes(p.pickup_status) && <button className="btn btn-primary btn-sm" type="button" onClick={() => update(p.pickup_id, 'collected')}>Mark collected</button>}
            {p.pickup_status === 'collected' && <button className="btn btn-primary btn-sm" type="button" onClick={() => update(p.pickup_id, 'completed')}>Mark completed</button>}
          </div>
          {p.latitude && p.recipient_lat && <MapView className="map-small" style={{ marginTop: 14 }} markers={[{ lat: p.latitude, lon: p.longitude, label: 'Pickup location', color: '#245C45' }, { lat: p.recipient_lat, lon: p.recipient_lon, label: p.recipient_org, color: '#E9A15B' }]} />}
        </div>
      ))}</div> : <div className="card"><EmptyState title="No pickups to coordinate" message="Accepted requests create pickups here." /></div>}
    </>
  )
}

export function DonorImpact() {
  const { data: mine } = useApi('/donations?mine=1&per_page=100')
  const { data: global } = useApi('/impact')
  const list = mine || []
  const completed = list.filter((d) => d.status === 'completed')
  const categories = useMemo(() => {
    const counts = {}
    list.forEach((d) => { counts[d.category] = (counts[d.category] || 0) + 1 })
    return { labels: Object.keys(counts), datasets: [{ data: Object.values(counts), backgroundColor: [palette.forest, palette.deep, palette.sage, palette.orange, palette.muted, '#8FAF9C', '#C7D6CB'], borderWidth: 0 }] }
  }, [list])
  return (
    <>
      <DashHead title="Impact Reports" subtitle="Your donation activity and the platform-wide totals." />
      <div className="dash-grid">
        <div className="stat-card"><div className="stat-icon"><Package size={18} /></div><div className="stat-number">{list.length}</div><div className="stat-name">Donations listed</div></div>
        <div className="stat-card"><div className="stat-icon"><CheckCircle2 size={18} /></div><div className="stat-number">{completed.length}</div><div className="stat-name">Completed</div></div>
        <div className="stat-card"><div className="stat-icon"><Recycle size={18} /></div><div className="stat-number">{completed.reduce((s, d) => s + Number(d.quantity || 0), 0).toLocaleString()}</div><div className="stat-name">Units handed over</div></div>
        <div className="stat-card"><div className="stat-icon"><Clock3 size={18} /></div><div className="stat-number">{global?.totals?.completed_pickups ?? '—'}</div><div className="stat-name">Platform pickups completed</div></div>
      </div>
      <div className="grid grid-2" style={{ marginTop: 22 }}>
        <div className="chart-box"><h4>Your listings by category</h4><Chart type="doughnut" data={categories} options={{ cutout: '65%' }} /></div>
        <div className="method-box"><h3>How these figures work</h3><p className="small">Your totals count listings and the recorded quantity of completed donations. Platform-wide estimated meals use the methodology on the <Link to="/impact">public impact page</Link>. No unsupported environmental claims are made.</p></div>
      </div>
    </>
  )
}
