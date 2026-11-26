import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, HandHeart, HeartHandshake, Leaf, MapPin, PackageCheck,
  Search, ShieldCheck, Sparkles, Store, Truck, Users, ClipboardList, Recycle,
} from 'lucide-react'
import { api } from '../api'
import DonationCard from '../components/DonationCard'
import { SkeletonCards } from '../components/UI'

const steps = [
  { icon: ClipboardList, title: 'List your surplus', text: 'Add what you have, how much, where it is and when it needs to be collected.' },
  { icon: Search, title: 'Organizations discover it', text: 'Verified local NGOs and community kitchens browse, filter and request what they need.' },
  { icon: Truck, title: 'Coordinate the pickup', text: 'Agree a collection time, update pickup status and keep everyone in the loop.' },
]

export default function Landing() {
  const [stats, setStats] = useState(null)
  const [featured, setFeatured] = useState(null)
  const [demo, setDemo] = useState(false)

  useEffect(() => {
    api('/impact').then((res) => { setStats(res.data.totals); setDemo(res.demo_data) }).catch(() => setStats({}))
    api('/donations?per_page=3&sort=urgency').then((res) => setFeatured(res.data)).catch(() => setFeatured([]))
  }, [])

  const numbers = [
    { label: 'Meals Supported', value: stats?.estimated_meals?.toLocaleString() ?? '—' },
    { label: 'Food Redistributed', value: stats ? `${Number(stats.waste_diverted_kg).toLocaleString()} kg` : '—' },
    { label: 'Active Donors', value: stats?.active_donors?.toLocaleString() ?? '—' },
    { label: 'Partner Organizations', value: stats?.partner_ngos?.toLocaleString() ?? '—' },
  ]

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="eyebrow">Food waste, meet community care</div>
            <h1>Good food deserves a better destination.</h1>
            <p className="lead">Connect surplus food with communities that need it. ShareSphere makes donating, discovering and redistributing surplus food simpler, faster and more meaningful.</p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/explore">Explore Donations <ArrowRight size={17} /></Link>
              <Link className="btn btn-secondary" to="/register">Start Donating</Link>
            </div>
            <div className="trust-row">
              <span><ShieldCheck size={16} /> Verified organizations</span>
              <span><MapPin size={16} /> Local, location-aware</span>
              <span><Leaf size={16} /> Transparent impact</span>
            </div>
          </div>
          <div className="hero-visual">
            <img src="/images/hero.jpg" alt="Fresh produce and food prepared for community distribution" />
            <div className="hero-note">
              <strong>Every surplus has a second purpose.</strong>
              <span className="small muted">List it, share it, see where it goes.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="impact-strip">
        <div className="container">
          <div className="between" style={{ marginBottom: 18 }}>
            <span className="eyebrow" style={{ color: 'var(--orange)', margin: 0 }}>Live platform totals</span>
            {demo && <span className="demo-pill">Includes labelled demo data</span>}
          </div>
          <div className="impact-strip-grid">
            {numbers.map((item) => <div key={item.label}><div className="stat-value">{item.value}</div><div className="stat-label">{item.label}</div></div>)}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="center" style={{ marginBottom: 52 }}>
            <div className="eyebrow">How ShareSphere works</div>
            <h2>A simple handover, from surplus to support.</h2>
            <p className="lead">No complex logistics. Just a clear, transparent path between food that is available and people who can use it.</p>
          </div>
          <div className="grid grid-3">
            {steps.map((step, i) => (
              <div className="card card-pad" key={step.title}>
                <div className="step-number">0{i + 1}</div>
                <div className="feature-icon"><step.icon size={22} /></div>
                <h3>{step.title}</h3>
                <p className="muted small" style={{ margin: 0 }}>{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-white">
        <div className="container grid grid-2" style={{ alignItems: 'center', gap: 60 }}>
          <div className="two-col-image"><img src="/images/community.jpg" alt="Community members sharing a meal together" /></div>
          <div>
            <div className="eyebrow">Why redistribution matters</div>
            <h2>Surplus food is a resource, not a waste problem.</h2>
            <p className="muted">Restaurants, bakeries and shops regularly have food that is perfectly good but cannot be sold. Community organizations need reliable access to fresh food. ShareSphere closes that gap.</p>
            <ul style={{ color: 'var(--muted)', lineHeight: 2 }}>
              <li>Keeps safe, properly stored food in circulation.</li>
              <li>Helps local organizations plan meals with confidence.</li>
              <li>Makes every handover visible and accountable.</li>
            </ul>
            <Link className="btn btn-secondary" to="/impact">See our impact methodology <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="between" style={{ marginBottom: 26 }}>
            <div>
              <div className="eyebrow">Available now</div>
              <h2 style={{ margin: 0 }}>Featured donations</h2>
            </div>
            <Link className="btn btn-secondary" to="/explore">Browse all donations <ArrowRight size={16} /></Link>
          </div>
          {featured === null ? <SkeletonCards /> : featured.length ? <div className="donation-grid">{featured.map((item) => <DonationCard key={item.id} item={item} />)}</div> : <p className="muted">No donations available yet.</p>}
        </div>
      </section>

      <section className="section section-sage">
        <div className="container grid grid-2" style={{ gap: 60 }}>
          <div>
            <div className="eyebrow">For donors</div>
            <h2>Give your surplus a clear next step.</h2>
            <p className="muted">Whether you run a restaurant, bakery, supermarket or want to help as an individual, listing takes minutes. You choose the pickup window and who can collect.</p>
            <div className="stack" style={{ gap: 14 }}>
              {[
                { icon: Store, title: 'Fast listing', text: 'Add quantity, category, storage details and pickup time in one form.' },
                { icon: ShieldCheck, title: 'You stay in control', text: 'Review every request before accepting. Set pickup instructions.' },
                { icon: Recycle, title: 'Visible impact', text: 'Track completed handovers and food saved in your dashboard.' },
              ].map((item) => (
                <div className="row" key={item.title} style={{ alignItems: 'flex-start' }}>
                  <div className="feature-icon" style={{ margin: 0, flex: 'none' }}><item.icon size={19} /></div>
                  <div><strong>{item.title}</strong><div className="muted small">{item.text}</div></div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="eyebrow">For NGOs and community organizations</div>
            <h2>Find food that fits your community.</h2>
            <p className="muted">Verified organizations can search by distance, category, urgency and quantity, then request exactly what they can collect.</p>
            <div className="stack" style={{ gap: 14 }}>
              {[
                { icon: PackageCheck, title: 'Smart matching', text: 'Rule-based recommendations explain why a donation fits your needs.' },
                { icon: Truck, title: 'Pickup coordination', text: 'Confirm schedules and update collection status without phone tag.' },
                { icon: Users, title: 'Build trust', text: 'Transparent records for every request, handover and completion.' },
              ].map((item) => (
                <div className="row" key={item.title} style={{ alignItems: 'flex-start' }}>
                  <div className="feature-icon" style={{ margin: 0, flex: 'none' }}><item.icon size={19} /></div>
                  <div><strong>{item.title}</strong><div className="muted small">{item.text}</div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section section-deep">
        <div className="container center">
          <div className="eyebrow">Our impact</div>
          <h2>Measured carefully. Shared transparently.</h2>
          <p className="lead" style={{ color: 'rgba(255,255,255,.75)' }}>Every number comes from platform records. Estimated meals and environmental equivalents are clearly explained — never presented as verified science.</p>
          <div className="grid grid-4" style={{ marginTop: 40 }}>
            {[
              { value: stats?.total_donations?.toLocaleString() ?? '—', label: 'Total donations' },
              { value: stats ? `${Number(stats.waste_diverted_kg).toLocaleString()} kg` : '—', label: 'Food diverted from waste' },
              { value: stats?.completed_pickups?.toLocaleString() ?? '—', label: 'Completed pickups' },
              { value: stats?.partner_ngos?.toLocaleString() ?? '—', label: 'Verified partner NGOs' },
            ].map((item) => <div className="card card-pad" key={item.label} style={{ background: 'rgba(255,255,255,.06)', borderColor: 'rgba(255,255,255,.15)' }}><div className="stat-value">{item.value}</div><div className="small" style={{ color: 'rgba(255,255,255,.72)' }}>{item.label}</div></div>)}
          </div>
          <Link className="btn btn-light" style={{ marginTop: 32 }} to="/impact">Explore the impact dashboard <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="center" style={{ marginBottom: 40 }}>
            <div className="eyebrow">Sample testimonials</div>
            <h2>What a smoother handover feels like.</h2>
            <p className="muted">Illustrative sample quotes for demonstration; not real customer testimonials.</p>
          </div>
          <div className="grid grid-3">
            {[
              { quote: 'We can see what is available nearby and request only what we can collect that day.', name: 'Sample recipient, Community kitchen' },
              { quote: 'Listing our end-of-day bakery surplus takes minutes, and we know exactly who collected it.', name: 'Sample donor, Neighbourhood bakery' },
              { quote: 'The pickup status means our volunteers no longer need to make endless confirmation calls.', name: 'Sample coordinator, Shelter organization' },
            ].map((t) => (
              <div className="card card-pad" key={t.name}>
                <HeartHandshake size={22} color="var(--forest)" />
                <p style={{ margin: '16px 0', fontFamily: 'DM Serif Display, Georgia, serif', fontSize: '1.15rem' }}>“{t.quote}”</p>
                <div className="small muted">{t.name}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-sm section-sage">
        <div className="container card card-pad between" style={{ background: 'var(--deep)', border: 0, color: 'var(--white)', padding: '44px 48px' }}>
          <div>
            <h2 style={{ color: 'var(--white)', marginBottom: 8 }}>Ready to turn surplus into support?</h2>
            <p style={{ color: 'rgba(255,255,255,.75)', margin: 0 }}>Join as a donor or a verified community organization today.</p>
          </div>
          <div className="row wrap">
            <Link className="btn btn-light" to="/register">Create an account <ArrowRight size={16} /></Link>
            <Link className="btn btn-outline-light" to="/explore">Browse donations</Link>
          </div>
        </div>
      </section>
    </>
  )
}
