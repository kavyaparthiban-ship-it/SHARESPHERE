import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { api } from '../api'
import { useAuth, useToast } from '../context/AppContext'
import { ErrorBanner } from '../components/UI'

const categories = ['Cooked Meals', 'Fruits', 'Vegetables', 'Bakery', 'Packaged Food', 'Dairy', 'Other']

function AuthAside() {
  return (
    <aside className="auth-aside">
      <div>
        <div className="eyebrow">Turning surplus into support</div>
        <h2>Good food should reach people, not landfills.</h2>
        <p>Join a community of donors and organizations making redistribution simple, visible and local.</p>
        <img src="/images/hero.jpg" alt="Fresh food ready for donation" />
      </div>
      <p className="small" style={{ margin: 0 }}>ShareSphere · A social impact platform</p>
    </aside>
  )
}

function PasswordInput({ value, onChange, placeholder = 'Password', id }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="password-wrap">
      <input id={id} type={visible ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder} required />
      <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={15} /> : <Eye size={15} />}</button>
    </div>
  )
}

export function Login() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { login } = useAuth()
  const { show } = useToast()
  const navigate = useNavigate()
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(form.email, form.password)
      show(`Welcome back, ${user.full_name.split(' ')[0]}.`)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally { setBusy(false) }
  }

  function quickFill(email, password) {
    setForm({ email, password })
    setError('')
  }

  return (
    <div className="auth-shell">
      <AuthAside />
      <div className="auth-panel">
        <div className="auth-card">
          <div className="eyebrow">Welcome back</div>
          <h1>Sign in to ShareSphere</h1>
          <p className="muted">Manage donations, requests and pickups from one place.</p>
          <form onSubmit={submit} style={{ marginTop: 28 }}>
            <ErrorBanner message={error} />
            <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@example.com" required /></div>
            <div className="field"><div className="between"><label htmlFor="password">Password</label><Link className="small" to="/forgot-password">Forgot password?</Link></div><PasswordInput id="password" value={form.password} onChange={set('password')} /></div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Login'}</button>
          </form>
          <p className="muted center small" style={{ marginTop: 22 }}>New here? <Link to="/register">Create an account</Link></p>
          <div className="form-alert" style={{ marginTop: 26 }}>
            <strong className="small">Demo accounts</strong>
            <div className="small" style={{ marginTop: 8, display: 'grid', gap: 6 }}>
              <button type="button" className="btn btn-ghost btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => quickFill('donor@sharesphere.test', 'Demo123!')}>Donor · donor@sharesphere.test <span>Fill</span></button>
              <button type="button" className="btn btn-ghost btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => quickFill('recipient@sharesphere.test', 'Demo123!')}>Recipient · recipient@sharesphere.test <span>Fill</span></button>
              <button type="button" className="btn btn-ghost btn-sm" style={{ justifyContent: 'space-between' }} onClick={() => quickFill('admin@sharesphere.test', 'Admin123!')}>Admin · admin@sharesphere.test <span>Fill</span></button>
            </div>
            <div className="tiny muted" style={{ marginTop: 6 }}>Demo password: Demo123! · Admin password: Admin123!</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function Register() {
  const [params] = useSearchParams()
  const [form, setForm] = useState({
    full_name: '', organization_name: '', email: '', phone: '', password: '', role: params.get('role') === 'recipient' ? 'recipient' : 'donor',
    address: '', latitude: '', longitude: '', organization_type: '', registration_details: '', capacity_kg: '150',
    needed_categories: [], terms: false,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { register } = useAuth()
  const { show } = useToast()
  const navigate = useNavigate()
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const recipient = form.role === 'recipient'

  function toggleCategory(cat) {
    setForm({ ...form, needed_categories: form.needed_categories.includes(cat) ? form.needed_categories.filter((c) => c !== cat) : [...form.needed_categories, cat] })
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await register(form)
      show(user.role === 'recipient' ? 'Account created. Your organization is awaiting verification.' : 'Welcome to ShareSphere.')
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally { setBusy(false) }
  }

  return (
    <div className="auth-shell">
      <AuthAside />
      <div className="auth-panel">
        <div className="auth-card" style={{ width: 'min(100%, 620px)' }}>
          <div className="eyebrow">Join the circle</div>
          <h1>Create your account</h1>
          <p className="muted">Start donating surplus food or request it for your community.</p>
          <form onSubmit={submit} style={{ marginTop: 26 }}>
            <ErrorBanner message={error} />
            <div className="field"><label>Account type</label><div className="row wrap">
              <button type="button" className={`btn ${form.role === 'donor' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setForm({ ...form, role: 'donor' })}>I want to donate</button>
              <button type="button" className={`btn ${recipient ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setForm({ ...form, role: 'recipient' })}>I represent an organization</button>
            </div></div>
            <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
              <div className="field"><label htmlFor="full_name">Full name</label><input id="full_name" value={form.full_name} onChange={set('full_name')} placeholder="Your name" required /></div>
              <div className="field"><label htmlFor="organization_name">Organization / business name</label><input id="organization_name" value={form.organization_name} onChange={set('organization_name')} placeholder={recipient ? 'Registered organization name' : 'Business name (optional)'} required={recipient} /></div>
              <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" required /></div>
              <div className="field"><label htmlFor="phone">Phone number</label><input id="phone" type="tel" value={form.phone} onChange={set('phone')} placeholder="+1 555 000 0000" /></div>
            </div>
            <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
              <div className="field"><label htmlFor="password">Password</label><PasswordInput id="password" value={form.password} onChange={set('password')} /><span className="field-hint">At least 8 characters.</span></div>
              <div className="field"><label htmlFor="address">Address</label><input id="address" value={form.address} onChange={set('address')} placeholder="Street, city" required={recipient} /></div>
            </div>
            <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
              <div className="field"><label htmlFor="latitude">Latitude <span className="muted">(optional)</span></label><input id="latitude" type="number" step="any" value={form.latitude} onChange={set('latitude')} placeholder="45.5152" /></div>
              <div className="field"><label htmlFor="longitude">Longitude <span className="muted">(optional)</span></label><input id="longitude" type="number" step="any" value={form.longitude} onChange={set('longitude')} placeholder="-122.6784" /></div>
            </div>
            {recipient && (
              <div className="card card-pad" style={{ background: 'var(--ivory)', marginBottom: 18 }}>
                <div className="row" style={{ marginBottom: 14 }}><ShieldCheck size={19} color="var(--forest)" /><strong>Organization verification</strong></div>
                <p className="small muted">Recipient organizations are reviewed by an administrator before they can request donations. Provide your registration reference and the food your community needs.</p>
                <div className="grid grid-2" style={{ gap: 0, columnGap: 16 }}>
                  <div className="field"><label htmlFor="organization_type">Organization type</label><select id="organization_type" value={form.organization_type} onChange={set('organization_type')} required><option value="">Select…</option><option>Community kitchen</option><option>Shelter</option><option>NGO</option><option>Food bank</option><option>Community organization</option></select></div>
                  <div className="field"><label htmlFor="capacity_kg">Approximate weekly capacity (kg)</label><input id="capacity_kg" type="number" min="1" value={form.capacity_kg} onChange={set('capacity_kg')} /></div>
                </div>
                <div className="field"><label htmlFor="registration_details">Registration details</label><textarea id="registration_details" value={form.registration_details} onChange={set('registration_details')} placeholder="Registration number, charity reference or a short description of your organization" required /></div>
                <div className="field"><label>Categories you need</label><div className="row wrap">{categories.map((cat) => <button type="button" key={cat} className={`btn ${form.needed_categories.includes(cat) ? 'btn-primary' : 'btn-secondary'} btn-sm`} onClick={() => toggleCategory(cat)}>{cat}</button>)}</div></div>
              </div>
            )}
            <label className="checkbox-row" style={{ marginBottom: 18 }}>
              <input type="checkbox" checked={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.checked })} required />
              <span>I agree to the <Link to="/terms">Terms of Service</Link> and confirm that I will list and handle food responsibly, following applicable food-safety guidance.</span>
            </label>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          </form>
          <p className="muted center small" style={{ marginTop: 20 }}>Already have an account? <Link to="/login">Sign in</Link></p>
        </div>
      </div>
    </div>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [devCode, setDevCode] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { show } = useToast()
  const navigate = useNavigate()

  async function requestCode(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const res = await api('/auth/forgot-password', { method: 'POST', body: { email } })
      setDevCode(res.dev_code || '')
      setMessage(res.message)
      show('Reset code generated.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function reset(e) {
    e.preventDefault(); setError(''); setBusy(true)
    try {
      const res = await api('/auth/reset-password', { method: 'POST', body: { email, code, password } })
      show(res.message)
      navigate('/login')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="auth-shell">
      <AuthAside />
      <div className="auth-panel">
        <div className="auth-card">
          <div className="eyebrow">Account recovery</div>
          <h1>Reset your password</h1>
          <p className="muted">Request a code, then choose a new password.</p>
          <div style={{ marginTop: 26 }}>
            <ErrorBanner message={error} />
            <form onSubmit={requestCode}>
              <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
              <button className="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Request reset code'}</button>
            </form>
            {message && <div className="form-alert" style={{ marginTop: 18 }}><strong>{message}</strong>{devCode && <p className="small" style={{ margin: '8px 0 0' }}>Demo mode (no email service configured): your code is <strong>{devCode}</strong>. This is not a production email flow.</p>}</div>}
            {devCode && (
              <form onSubmit={reset} style={{ marginTop: 18 }}>
                <div className="field"><label htmlFor="code">Reset code</label><input id="code" value={code} onChange={(e) => setCode(e.target.value)} required /></div>
                <div className="field"><label htmlFor="new-password">New password</label><PasswordInput id="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <button className="btn btn-primary btn-block" type="submit" disabled={busy}>Update password</button>
              </form>
            )}
            <p className="center small" style={{ marginTop: 20 }}><Link to="/login">Back to login</Link></p>
          </div>
        </div>
      </div>
    </div>
  )
}
