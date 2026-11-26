import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity, CheckCircle2, ClipboardCheck, FileText, RefreshCw, ShieldCheck,
  Trash2, UsersRound, XCircle,
} from 'lucide-react'
import { api, formatDate } from '../api'
import { useToast } from '../context/AppContext'
import { useApi } from '../useApi'
import { DashHead } from '../components/DashboardLayout'
import Chart, { palette } from '../components/Chart'
import { ConfirmDialog, EmptyState, ErrorBanner, Modal, StatusTag } from '../components/UI'
import { Loading } from '../components/Layout'

export function AdminOverview() {
  const { data, loading, error, reload } = useApi('/admin/summary')
  const cards = data ? [
    ['Total users', data.total_users, UsersRound],
    ['Total donors', data.donors, UsersRound],
    ['Recipient organizations', data.recipients, ShieldCheck],
    ['Total donations', data.donations, Activity],
    ['Pending verification', data.pending_verification, ClipboardCheck],
    ['Active requests', data.active_requests, FileText],
  ] : []
  return (
    <>
      <DashHead title="Platform overview" subtitle="Administration, verification and reporting." action={<button className="btn btn-secondary" type="button" onClick={reload}><RefreshCw size={15} /> Refresh</button>} />
      <ErrorBanner message={error} />
      {loading ? <Loading /> : <>
        <div className="dash-grid">{cards.map(([label, value, Icon]) => <div className="stat-card" key={label}><div className="stat-icon"><Icon size={18} /></div><div className="stat-number">{value}</div><div className="stat-name">{label}</div></div>)}</div>
        <div className="grid grid-2" style={{ marginTop: 22 }}>
          <div className="dash-panel"><div className="dash-panel-head"><h3>Operations snapshot</h3></div><div className="detail-facts"><div className="fact"><span>Live listings</span><strong>{data?.live_listings}</strong></div><div className="fact"><span>Completed pickups</span><strong>{data?.completed_pickups}</strong></div><div className="fact"><span>Pending reviews</span><strong>{data?.pending_verification}</strong></div><div className="fact"><span>Open requests</span><strong>{data?.active_requests}</strong></div></div></div>
          <div className="dash-panel"><div className="dash-panel-head"><h3>Quick actions</h3></div><div className="grid grid-2" style={{ gap: 12 }}>
            <Link className="btn btn-secondary" to="/admin/verifications" style={{ justifyContent: 'flex-start' }}><ShieldCheck size={16} /> Verify organizations</Link>
            <Link className="btn btn-secondary" to="/admin/donations" style={{ justifyContent: 'flex-start' }}><Activity size={16} /> Moderate listings</Link>
            <Link className="btn btn-secondary" to="/admin/reports" style={{ justifyContent: 'flex-start' }}><FileText size={16} /> View reports</Link>
            <Link className="btn btn-secondary" to="/admin/users" style={{ justifyContent: 'flex-start' }}><UsersRound size={16} /> Manage users</Link>
          </div></div>
        </div>
      </>}
    </>
  )
}

export function AdminUsers() {
  const { data, loading, error, reload } = useApi('/admin/users')
  const { show } = useToast()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  async function setStatus(id, status) {
    try { const res = await api(`/admin/users/${id}/status`, { method: 'PATCH', body: { status } }); show(res.message); reload() }
    catch (e) { show(e.message, 'error') }
  }
  const rows = (data || []).filter((u) => (!role || u.role === role) && (!q || `${u.full_name} ${u.email} ${u.organization_name || ''}`.toLowerCase().includes(q.toLowerCase())))
  return (
    <>
      <DashHead title="Manage Users" subtitle={`${data?.length || 0} accounts on the platform.`} />
      <div className="row wrap" style={{ marginBottom: 16 }}><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or organization" style={{ maxWidth: 320 }} /><select value={role} onChange={(e) => setRole(e.target.value)} style={{ maxWidth: 180 }}><option value="">All roles</option><option value="donor">Donors</option><option value="recipient">Recipients</option><option value="admin">Admins</option></select></div>
      <ErrorBanner message={error} />
      {loading ? <Loading /> : <div className="dash-panel"><div className="table-wrap"><table><thead><tr><th>User</th><th>Organization</th><th>Role</th><th>Status</th><th>Activity</th><th>Action</th></tr></thead><tbody>{rows.map((u) => <tr key={u.id}><td><strong>{u.full_name}</strong><div className="tiny muted">{u.email}</div></td><td>{u.organization_name || '—'}<div className="tiny muted">{u.verification_status || ''}</div></td><td>{u.role}</td><td><StatusTag status={u.status} /></td><td className="small">{u.donation_count} donations · {u.request_count} requests</td><td>{u.status === 'active' ? <button className="btn btn-danger btn-sm" type="button" onClick={() => setStatus(u.id, 'suspended')}>Suspend</button> : <button className="btn btn-secondary btn-sm" type="button" onClick={() => setStatus(u.id, 'active')}>Activate</button>}</td></tr>)}</tbody></table></div>{!rows.length && <EmptyState title="No users found" message="Adjust your search or filter." />}</div>}
    </>
  )
}

export function AdminVerifications() {
  const [status, setStatus] = useState('pending')
  const { data, loading, error, reload } = useApi(`/admin/verifications?status=${status}`)
  const { show } = useToast()
  const [review, setReview] = useState(null)
  const [note, setNote] = useState('')
  async function submit(action) {
    try { const res = await api(`/admin/verifications/${review.id}`, { method: 'POST', body: { action, note } }); show(res.message); setReview(null); setNote(''); reload() }
    catch (e) { show(e.message, 'error') }
  }
  return (
    <>
      <DashHead title="Organization verification" subtitle="Review recipient organizations before enabling requests." />
      <div className="row wrap" style={{ marginBottom: 16 }}>{['pending', 'verified', 'rejected'].map((s) => <button key={s} className={`btn ${status === s ? 'btn-primary' : 'btn-secondary'} btn-sm`} type="button" onClick={() => setStatus(s)}>{s}</button>)}</div>
      <ErrorBanner message={error} />
      {loading ? <Loading /> : data?.length ? <div className="grid grid-2">{data.map((org) => (
        <div className="dash-panel" key={org.id}>
          <div className="between"><h3 style={{ margin: 0 }}>{org.organization_name}</h3><StatusTag status={org.verification_status} /></div>
          <div className="detail-facts" style={{ margin: '12px 0' }}><div className="fact"><span>Type</span><strong>{org.organization_type}</strong></div><div className="fact"><span>Capacity</span><strong>{org.capacity_kg} kg</strong></div><div className="fact"><span>Contact</span><strong>{org.email}</strong></div><div className="fact"><span>Phone</span><strong>{org.phone || '—'}</strong></div></div>
          <p className="small muted"><strong>Registration:</strong> {org.registration_details}</p>
          <p className="small muted">{org.address}</p>
          <div className="row wrap" style={{ marginTop: 12 }}>{(Array.isArray(org.needed_categories) ? org.needed_categories : []).map((c) => <span className="tag" key={c}>{c}</span>)}</div>
          {org.verification_note && <p className="small muted" style={{ marginTop: 10 }}>Review note: {org.verification_note}</p>}
          {org.verification_status === 'pending' && <button className="btn btn-primary btn-sm" type="button" style={{ marginTop: 14 }} onClick={() => setReview(org)}>Review application</button>}
        </div>
      ))}</div> : <div className="card"><EmptyState title={`No ${status} organizations`} message="Verification requests will appear here." /></div>}
      {review && <Modal title={`Review ${review.organization_name}`} onClose={() => setReview(null)}>
        <p className="small muted">Check the submitted details before deciding. Approved organizations can request donations.</p>
        <div className="field"><label>Review note (optional)</label><textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason or note for the organization" /></div>
        <div className="row wrap"><button className="btn btn-primary" type="button" onClick={() => submit('approve')}><CheckCircle2 size={15} /> Approve</button><button className="btn btn-danger" type="button" onClick={() => submit('reject')}><XCircle size={15} /> Reject</button></div>
      </Modal>}
    </>
  )
}

export function AdminDonations() {
  const { data, loading, error, reload } = useApi('/admin/donations')
  const { show } = useToast()
  const [removing, setRemoving] = useState(null)
  async function remove() {
    try { const res = await api(`/admin/donations/${removing.id}`, { method: 'DELETE' }); show(res.message); setRemoving(null); reload() }
    catch (e) { show(e.message, 'error') }
  }
  return (
    <>
      <DashHead title="Donation Listings" subtitle="Moderate all listings across the platform." />
      <ErrorBanner message={error} />
      {loading ? <Loading /> : <div className="dash-panel"><div className="table-wrap"><table><thead><tr><th>Listing</th><th>Donor</th><th>Category</th><th>Quantity</th><th>Status</th><th>Actions</th></tr></thead><tbody>{(data || []).map((d) => <tr key={d.id}><td><strong>{d.title}</strong><div className="tiny muted">{d.is_demo ? 'Demo listing' : formatDate(d.created_at)}</div></td><td>{d.donor_name}</td><td>{d.category}</td><td>{d.remaining_quantity} {d.unit}</td><td><StatusTag status={d.status} /></td><td><div className="dash-actions"><Link className="btn btn-ghost btn-sm" to={`/donations/${d.id}`}>View</Link><button className="btn btn-danger btn-sm" type="button" onClick={() => setRemoving(d)}><Trash2 size={14} /></button></div></td></tr>)}</tbody></table></div></div>}
      {removing && <ConfirmDialog title="Remove this listing?" message={`'${removing.title}' will be removed and the donor notified.`} confirmLabel="Remove listing" danger onClose={() => setRemoving(null)} onConfirm={remove} />}
    </>
  )
}

function MonitorTable({ endpoint, title, subtitle }) {
  const { data, loading, error } = useApi(endpoint)
  return (
    <>
      <DashHead title={title} subtitle={subtitle} />
      <ErrorBanner message={error} />
      {loading ? <Loading /> : <div className="dash-panel"><div className="table-wrap"><table><thead><tr><th>Reference</th><th>Donation</th><th>Organization</th><th>Quantity</th><th>Status</th><th>Schedule</th></tr></thead><tbody>{(data || []).map((r) => <tr key={r.id}><td>#{r.id}</td><td><strong>{r.title}</strong></td><td>{r.recipient_org || r.recipient_name}</td><td>{r.requested_quantity} {r.unit}</td><td><StatusTag status={r.effective_status || r.pickup_status} /></td><td>{formatDate(r.pickup_schedule || r.pickup_preference)}</td></tr>)}</tbody></table></div>{!data?.length && <EmptyState title="No records" message="Nothing to monitor right now." />}</div>}
    </>
  )
}

export const AdminRequests = () => <MonitorTable endpoint="/admin/requests" title="Request Monitor" subtitle="All donation requests across the platform." />
export const AdminPickups = () => <MonitorTable endpoint="/admin/pickups" title="Pickup Monitor" subtitle="Collection status for accepted requests." />

export function AdminReports() {
  const { data, loading, error, reload } = useApi('/admin/reports')
  const { data: impact } = useApi('/impact')
  const { show } = useToast()
  const chart = useMemo(() => impact ? {
    labels: impact.monthly.map((m) => new Date(`${m.month}-02`).toLocaleString('en-US', { month: 'short' })),
    datasets: [{ label: 'Donations', data: impact.monthly.map((m) => m.donations), backgroundColor: palette.forest, borderRadius: 5 }, { label: 'Completed', data: impact.monthly.map((m) => m.completed), backgroundColor: palette.orange, borderRadius: 5 }],
  } : null, [impact])
  async function refresh() {
    try { const res = await api('/admin/stats/refresh', { method: 'POST' }); show(`${res.message} ${res.data.records_added} records added.`, res.data.records_added ? 'success' : 'info'); reload() }
    catch (e) { show(e.message, 'error') }
  }
  return (
    <>
      <DashHead title="Reports & Statistics" subtitle="Derived directly from database records." action={<button className="btn btn-secondary" type="button" onClick={refresh}><RefreshCw size={15} /> Recalculate impact</button>} />
      <ErrorBanner message={error} />
      {loading ? <Loading /> : <>
        <div className="dash-grid">{Object.entries(data?.report || {}).map(([key, value]) => <div className="stat-card" key={key}><div className="stat-number">{value}</div><div className="stat-name">{key.replaceAll('_', ' ')}</div></div>)}</div>
        <div className="grid grid-2" style={{ marginTop: 22 }}>
          <div className="chart-box"><h4>Monthly activity</h4>{chart && <Chart type="bar" data={chart} />}</div>
          <div className="dash-panel"><div className="dash-panel-head"><h3>Recent activity</h3></div>{(data?.recent_activity || []).map((a, i) => <div className="list-item" key={i}><div><strong>{a.label}</strong><div className="small muted">{formatDate(a.created_at)}</div></div><StatusTag status={a.type} /></div>)}</div>
        </div>
        <div className="method-box" style={{ marginTop: 22 }}><h3>Managing platform statistics</h3><p className="small" style={{ margin: 0 }}>Impact figures are derived from donation, request, pickup and impact records. “Recalculate impact” adds missing impact records for pickups already marked completed. There are no manually editable vanity metrics.</p></div>
      </>}
    </>
  )
}
