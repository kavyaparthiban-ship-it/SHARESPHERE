import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardList, HeartHandshake, MapPin, Search, Truck } from 'lucide-react'

const steps = [
  { icon: ClipboardList, title: '1. Create a listing', text: 'Describe the food, quantity, unit, storage requirements, allergens and pickup deadline.' },
  { icon: Search, title: '2. Discover and request', text: 'Verified organizations search local listings and request an amount they can collect.' },
  { icon: Truck, title: '3. Confirm and collect', text: 'Donors accept and schedule. Both sides update pickup status through to completion.' },
]

export function HowItWorks() {
  return (
    <>
      <section className="page-hero"><div className="container"><div className="eyebrow">How it works</div><h1>From surplus to support in four clear steps.</h1><p>ShareSphere keeps the handover simple and accountable for donors and community organizations.</p></div></section>
      <section className="section"><div className="container">
        <div className="grid grid-3">{steps.map((s) => <div className="card card-pad" key={s.title}><div className="feature-icon"><s.icon size={22} /></div><h3>{s.title}</h3><p className="muted small">{s.text}</p></div>)}</div>
        <div className="card card-pad" style={{ marginTop: 24, background: 'var(--sage)' }}>
          <h3>4. See the impact</h3>
          <p className="muted" style={{ margin: 0 }}>Completed pickups create impact records. Totals, monthly trends and category breakdowns are calculated from platform data, with assumptions explained on the <Link to="/impact">impact page</Link>.</p>
        </div>
        <div className="center" style={{ marginTop: 40 }}><Link className="btn btn-primary" to="/register">Get started <ArrowRight size={16} /></Link></div>
      </div></section>
    </>
  )
}

export function About() {
  return (
    <>
      <section className="page-hero"><div className="container"><div className="eyebrow">About ShareSphere</div><h1>Built around a simple belief.</h1><p>Safe, surplus food should reach people who need it before it is wasted.</p></div></section>
      <section className="section"><div className="container grid grid-2" style={{ gap: 56, alignItems: 'center' }}>
        <div className="two-col-image"><img src="/images/community.jpg" alt="Community food sharing" /></div>
        <div>
          <h2>A practical platform for real-world redistribution.</h2>
          <p className="muted">ShareSphere is a demonstration social-impact product for donors, shelters, food banks and community kitchens. It focuses on transparent listings, verified recipients, clear pickup coordination and honest impact measurement.</p>
          <p className="muted">The platform does not certify that listed food is safe. Donors remain responsible for storing, labelling and listing food in line with applicable food-safety guidance.</p>
          <Link className="btn btn-secondary" to="/impact">See our methodology</Link>
        </div>
      </div></section>
    </>
  )
}

export function Contact() {
  return (
    <>
      <section className="page-hero"><div className="container"><div className="eyebrow">Contact</div><h1>We'd love to hear from you.</h1><p>Questions about donating, verification or partnerships? Reach out to the team.</p></div></section>
      <section className="section"><div className="container grid grid-3">
        <div className="card card-pad"><div className="feature-icon"><HeartHandshake size={20} /></div><h3>General enquiries</h3><p className="muted small">Partnerships, feedback and support.</p><a href="mailto:hello@sharesphere.example">hello@sharesphere.example</a></div>
        <div className="card card-pad"><div className="feature-icon"><MapPin size={20} /></div><h3>Community partners</h3><p className="muted small">Verification and organization questions.</p><a href="mailto:partners@sharesphere.example">partners@sharesphere.example</a></div>
        <div className="card card-pad"><div className="feature-icon"><Truck size={20} /></div><h3>Pickup support</h3><p className="muted small">Need help with a listing or collection?</p><a href="mailto:support@sharesphere.example">support@sharesphere.example</a></div>
      </div>
      <div className="form-alert" style={{ marginTop: 24, maxWidth: 760 }}>These addresses are illustrative for this local demo; no email service is connected.</div>
      </section>
    </>
  )
}

export function Privacy() {
  return (
    <>
      <section className="page-hero"><div className="container"><div className="eyebrow">Legal</div><h1>Privacy policy</h1><p>How this demo application handles your information.</p></div></section>
      <section className="section"><div className="container narrow">
        <div className="card card-pad">
          <h3>What we store</h3>
          <p className="muted">ShareSphere stores account details, organization information, donation listings, requests, pickup records and in-app notifications in a local MySQL database. Passwords are stored as salted hashes, never in plain text.</p>
          <h3 style={{ marginTop: 26 }}>Location data</h3>
          <p className="muted">Coordinates are used only for distance filters and maps. Demo records are labelled. The application does not track your device location unless you explicitly allow it in your browser.</p>
          <h3 style={{ marginTop: 26 }}>Demo environment</h3>
          <p className="muted">This build is intended for local demonstration. Do not enter real personal or business-sensitive information.</p>
        </div>
      </div></section>
    </>
  )
}

export function Terms() {
  return (
    <>
      <section className="page-hero"><div className="container"><div className="eyebrow">Legal</div><h1>Terms of service</h1><p>Using ShareSphere responsibly.</p></div></section>
      <section className="section"><div className="container narrow"><div className="card card-pad">
        <h3>Listings and food safety</h3>
        <p className="muted">Donors are responsible for listing accurate quantities, storage conditions and allergen information, and for following applicable food-safety guidance. ShareSphere does not inspect, certify or guarantee the safety of any listed food.</p>
        <h3 style={{ marginTop: 26 }}>Verification</h3>
        <p className="muted">Organizations requesting food must provide accurate details and complete administrator verification before submitting requests.</p>
        <h3 style={{ marginTop: 26 }}>Fair use</h3>
        <p className="muted">Do not list unsafe food, request more than you can collect, or misrepresent your organization. Administrators may remove listings or suspend accounts that breach these terms.</p>
      </div></div></section>
    </>
  )
}
