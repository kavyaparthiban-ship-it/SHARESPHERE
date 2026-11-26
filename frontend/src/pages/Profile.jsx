import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, UserRound } from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../context/AppContext'
import { useApi } from '../useApi'
import { DashHead } from '../components/DashboardLayout'
import { ErrorBanner, StatusTag } from '../components/UI'
import { Loading } from '../components/Layout'

const categories = ['Cooked Meals', 'Fruits', 'Vegetables', 'Bakery', 'Packaged Food', 'Dairy', 'Other']

export default function Profile() {
  const { user, organization, reloadProfile } = useAuth()
  const { data, loading } = useApi('/profile')
  const { show } = useToast()
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading || !data) return <Loading />
  const current = form || {
    full_name: data.user.full_name || '',
    phone: data.user.phone || '',
    organization_name: data.organization?.organization_name || '',
    organization_type: data.organization?.organization_type || '',
    address: data.organization?.address || '',
    latitude: data.organization?.latitude || '',
    longitude: data.organization?.longitude || '',
    capacity_kg: data.organization?.capacity_kg || '',
    needed_categories: data.organization?.needed_categories || [],
  }
  const set = (k) => (e) => setForm({ ...current, [k]: e.target.value })

  async function save(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const res = await api('/profile', { method: 'PUT', body: current })
      await reloadProfile()
      setForm(null)
      show(res.message)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  function toggle(cat) {
    const list = current.needed_categories || []
    setForm({ ...current, needed_categories: list.includes(cat) ? list.filter((c) => c !== cat) : [...list, cat] })
  }

  return (
    <>
      <DashHead title="Profile" subtitle="Your account and organization details." />
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', gap: 24 }}>
        <form className="dash-panel" onSubmit={save}>
          <div className="row" style={{ marginBottom: 18 }}><div className="feature-icon" style={{ margin: 0 }}><UserRound size={20} /></div><div><h3 style={{ margin: 0 }}>Account details</h3><div className="small muted">Signed in as {data.user.email} · {user?.role}</div></div></div>
          <ErrorBanner message={error} />
          <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
            <div className="field"><label>Full name</label><input value={current.full_name} onChange={set('full_name')} required /></div>
            <div className="field"><label>Phone</label><input value={current.phone} onChange={set('phone')} /></div>
            <div className="field"><label>Organization / business name</label><input value={current.organization_name} onChange={set('organization_name')} /></div>
            <div className="field"><label>Organization type</label><input value={current.organization_type} onChange={set('organization_type')} /></div>
          </div>
          <div className="field"><label>Address</label><input value={current.address} onChange={set('address')} /></div>
          <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
            <div className="field"><label>Latitude</label><input type="number" step="any" value={current.latitude} onChange={set('latitude')} /></div>
            <div className="field"><label>Longitude</label><input type="number" step="any" value={current.longitude} onChange={set('longitude')} /></div>
          </div>
          {user?.role === 'recipient' && <>
            <div className="field"><label>Approximate weekly capacity (kg)</label><input type="number" min="1" value={current.capacity_kg} onChange={set('capacity_kg')} /></div>
            <div className="field"><label>Categories you need</label><div className="row wrap">{categories.map((c) => <button type="button" key={c} className={`btn ${current.needed_categories.includes(c) ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => toggle(c)}>{c}</button>)}</div></div>
          </>}
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </form>
        <div>
          <div className="dash-panel">
            <div className="row" style={{ marginBottom: 12 }}><ShieldCheck size={19} color="var(--forest)" /><h3 style={{ margin: 0 }}>Account status</h3></div>
            <div className="list-item"><span className="small muted">Role</span><strong>{user?.role}</strong></div>
            <div className="list-item"><span className="small muted">Account</span><StatusTag status={data.user.status} /></div>
            {organization && <div className="list-item"><span className="small muted">Verification</span><StatusTag status={organization.verification_status} /></div>}
            <div className="list-item"><span className="small muted">Donations listed</span><strong>{data.counts?.donations || 0}</strong></div>
            <div className="list-item"><span className="small muted">Requests submitted</span><strong>{data.counts?.requests || 0}</strong></div>
            {organization?.verification_note && <p className="small muted" style={{ marginTop: 12 }}>Note: {organization.verification_note}</p>}
          </div>
          <div className="dash-panel" style={{ marginTop: 20 }}>
            <h3>Security</h3>
            <p className="small muted">Need to change your password? Use the demo reset flow.</p>
            <Link className="btn btn-secondary btn-sm" to="/forgot-password">Reset password</Link>
          </div>
        </div>
      </div>
    </>
  )
}
