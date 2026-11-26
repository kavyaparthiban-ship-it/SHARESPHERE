import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, CalendarClock, CheckCircle2, Clock3, Leaf,
  MapPin, Package, ShieldCheck, UserRound,
} from 'lucide-react'
import { api, formatDate, isUrgent } from '../api'
import { useAuth, useToast } from '../context/AppContext'
import MapView from '../components/MapView'
import { Modal, StatusTag } from '../components/UI'
import { Loading } from '../components/Layout'

export default function DonationDetails() {
  const { id } = useParams()
  const { user, organization } = useAuth()
  const { show } = useToast()
  const navigate = useNavigate()
  const [item, setItem] = useState(null)
  const [error, setError] = useState('')
  const [activeImage, setActiveImage] = useState(0)
  const [requestOpen, setRequestOpen] = useState(false)
  const [form, setForm] = useState({ requested_quantity: '', pickup_preference: '', message: '' })
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    api(`/donations/${id}`).then((res) => { if (active) { setItem(res.data); setForm((f) => ({ ...f, requested_quantity: res.data.remaining_quantity })) } })
      .catch((e) => { if (active) setError(e.message) })
    return () => { active = false }
  }, [id])

  if (error) return <div className="container section"><div className="form-error">{error}</div><Link className="btn btn-secondary" to="/explore">Back to donations</Link></div>
  if (!item) return <div className="container section"><Loading label="Loading donation…" /></div>

  const images = item.images?.length ? item.images : ['/images/community.jpg']
  const canRequest = user?.role === 'recipient' && organization?.verification_status === 'verified' && item.status === 'available' && Number(item.remaining_quantity) > 0
  const markers = [
    { lat: item.latitude, lon: item.longitude, label: item.title, sublabel: item.address, color: '#245C45' },
    ...(organization?.latitude && organization?.longitude ? [{ lat: organization.latitude, lon: organization.longitude, label: organization.organization_name, sublabel: 'Your organization (saved location)', color: '#E9A15B' }] : []),
  ]

  async function submitRequest(e) {
    e.preventDefault()
    setFormError('')
    const qty = Number(form.requested_quantity)
    if (!qty || qty > Number(item.remaining_quantity)) { setFormError(`Requested quantity must be between 1 and ${item.remaining_quantity} ${item.unit}.`); return }
    if (!form.pickup_preference) { setFormError('Choose a preferred pickup date and time.'); return }
    setBusy(true)
    try {
      await api(`/donations/${item.id}/requests`, { method: 'POST', body: form })
      setRequestOpen(false)
      show('Request submitted. You can track it in My Requests.')
      navigate('/recipient/requests')
    } catch (err) { setFormError(err.message) } finally { setBusy(false) }
  }

  return (
    <>
      <section className="section-sm">
        <div className="container">
          <Link className="btn btn-ghost btn-sm" to="/explore" style={{ marginBottom: 18 }}><ArrowLeft size={15} /> Back to donations</Link>
          <div className="detail-grid">
            <div>
              <img className="gallery-main" src={images[activeImage]} alt={item.title} />
              {images.length > 1 && <div className="gallery-thumbs">{images.map((src, i) => <img key={src + i} src={src} alt={`${item.title} view ${i + 1}`} className={i === activeImage ? 'active' : ''} onClick={() => setActiveImage(i)} />)}</div>}
              <div className="card card-pad" style={{ marginTop: 24 }}>
                <h3>About this donation</h3>
                <p className="muted">{item.description}</p>
                <div className="detail-facts">
                  <div className="fact"><span>Quantity available</span><strong>{item.remaining_quantity} {item.unit}</strong></div>
                  <div className="fact"><span>Food category</span><strong>{item.category}</strong></div>
                  <div className="fact"><span>Food type</span><strong>{item.food_type.replace('-', ' ')}</strong></div>
                  <div className="fact"><span>Allergen information</span><strong>{item.allergen_details || 'Not specified'}</strong></div>
                  <div className="fact"><span>Storage</span><strong>{item.storage_details || 'Not specified'}</strong></div>
                  <div className="fact"><span>Preparation / packaging</span><strong>{item.preparation_time || 'Not specified'}</strong></div>
                  <div className="fact"><span>Best before</span><strong>{formatDate(item.best_before) || 'Not specified'}</strong></div>
                  <div className="fact"><span>Pickup deadline</span><strong>{formatDate(item.pickup_deadline)}</strong></div>
                </div>
                <div className="form-alert" style={{ margin: 0 }}><AlertTriangle size={15} /> Food safety remains the donor's responsibility. ShareSphere does not certify that listed food is safe. Check storage, allergens and dates at collection.</div>
              </div>
              <div className="card card-pad" style={{ marginTop: 24 }}>
                <h3>Pickup location</h3>
                <p className="muted"><MapPin size={15} style={{ display: 'inline' }} /> {item.address}</p>
                <MapView className="map-small" markers={markers} center={item.latitude ? { lat: item.latitude, lon: item.longitude } : undefined} />
                <p className="map-note">Based on donor-supplied coordinates{item.is_demo ? ' · demo location' : ''}. Map tiles © OpenStreetMap contributors.</p>
                <h4 style={{ marginTop: 20 }}>Pickup instructions</h4>
                <p className="muted small" style={{ margin: 0 }}>{item.pickup_instructions || 'No special instructions provided.'}</p>
              </div>
            </div>
            <aside className="detail-side">
              <div className="row wrap" style={{ marginBottom: 10 }}><StatusTag status={item.status} />{item.is_demo && <span className="tag tag-outline">Demo listing</span>}{isUrgent(item.pickup_deadline) && <span className="tag tag-urgent">Urgent</span>}</div>
              <h1 style={{ fontSize: '2.1rem' }}>{item.title}</h1>
              <div className="row" style={{ marginBottom: 16 }}><span className="tag">{item.category}</span><span className="tag tag-outline">{item.unit}</span></div>
              <div className="list-item"><div><strong>Donor</strong><div className="small muted">{item.donor_organization || 'Individual donor'}</div></div><div className="small">{item.donor_name}</div></div>
              <div className="list-item"><div><strong>Available until</strong><div className="small muted">{formatDate(item.pickup_deadline)}</div></div><Clock3 size={17} color="var(--forest)" /></div>
              <div className="list-item"><div><strong>Quantity</strong><div className="small muted">{item.remaining_quantity} {item.unit} remaining</div></div><Package size={17} color="var(--forest)" /></div>
              {item.match && <div className="recommend-box"><div className="row" style={{ marginBottom: 6 }}><SparkleIcon /> <strong>Match score {item.match.score}/100</strong></div>{item.match.explanation}<div className="tiny" style={{ marginTop: 8 }}>Rule-based matching, not AI.</div></div>}
              {canRequest ? (
                <button className="btn btn-primary btn-block" type="button" onClick={() => setRequestOpen(true)}>Request Donation</button>
              ) : !user ? (
                <Link className="btn btn-primary btn-block" to="/login">Sign in as a recipient to request</Link>
              ) : user.role !== 'recipient' ? (
                <div className="form-alert" style={{ margin: 0 }}>Only verified recipient organizations can request donations.</div>
              ) : organization?.verification_status !== 'verified' ? (
                <div className="form-alert" style={{ margin: 0 }}>Your organization is awaiting verification. Requesting will be enabled once an administrator approves it.</div>
              ) : (
                <div className="form-alert" style={{ margin: 0 }}>This donation is no longer available for requests.</div>
              )}
              <p className="small muted" style={{ marginTop: 14 }}><ShieldCheck size={14} /> Contact details are shared with verified recipients after a request is submitted.</p>
              <div className="fact" style={{ marginTop: 16 }}><span>Donor contact</span><strong>{item.donor_email}</strong><strong>{item.donor_phone || 'No phone listed'}</strong></div>
            </aside>
          </div>
        </div>
      </section>

      {requestOpen && (
        <Modal title="Request this donation" onClose={() => setRequestOpen(false)}>
          <div className="row" style={{ marginBottom: 16 }}><Leaf size={18} color="var(--forest)" /><div><strong>{item.title}</strong><div className="small muted">{item.remaining_quantity} {item.unit} available</div></div></div>
          <form onSubmit={submitRequest}>
            {formError && <div className="form-error">{formError}</div>}
            <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
              <div className="field"><label htmlFor="qty">Requested quantity ({item.unit})</label><input id="qty" type="number" min="1" max={item.remaining_quantity} step="any" value={form.requested_quantity} onChange={(e) => setForm({ ...form, requested_quantity: e.target.value })} required /></div>
              <div className="field"><label htmlFor="preference">Preferred pickup</label><input id="preference" type="datetime-local" value={form.pickup_preference} onChange={(e) => setForm({ ...form, pickup_preference: e.target.value })} required /></div>
            </div>
            <div className="card card-pad" style={{ background: 'var(--ivory)', marginBottom: 18 }}>
              <div className="row" style={{ marginBottom: 6 }}><UserRound size={17} color="var(--forest)" /><strong>Organization details</strong></div>
              <div className="small muted">{organization?.organization_name || 'Your organization'} · {organization?.address || 'No address saved'} · Capacity {organization?.capacity_kg || '—'} kg</div>
            </div>
            <div className="field"><label htmlFor="message">Additional message</label><textarea id="message" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Tell the donor when and how you can collect" /></div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit request'}</button>
          </form>
        </Modal>
      )}
    </>
  )
}

function SparkleIcon() {
  return <CheckCircle2 size={17} color="var(--forest)" />
}
