import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Info } from 'lucide-react'
import { api } from '../api'
import Chart, { palette } from '../components/Chart'
import MapView from '../components/MapView'
import { Loading } from '../components/Layout'

export default function Impact() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => { api('/impact').then((r) => setData(r.data)).catch((e) => setError(e.message)) }, [])

  const monthly = useMemo(() => data ? {
    labels: data.monthly.map((m) => new Date(`${m.month}-02`).toLocaleString('en-US', { month: 'short' })),
    datasets: [
      { label: 'Donations listed', data: data.monthly.map((m) => m.donations), borderColor: palette.forest, backgroundColor: 'rgba(36,92,69,.1)', fill: true, tension: .35, pointBackgroundColor: palette.forest },
      { label: 'Pickups completed', data: data.monthly.map((m) => m.completed), borderColor: palette.orange, backgroundColor: 'rgba(233,161,91,.08)', fill: true, tension: .35, pointBackgroundColor: palette.orange },
    ],
  } : null, [data])

  const categories = useMemo(() => data ? {
    labels: data.categories.map((c) => c.category),
    datasets: [{ data: data.categories.map((c) => c.count), backgroundColor: [palette.forest, palette.deep, palette.sage, palette.orange, palette.muted, '#8FAF9C', '#C7D6CB'], borderWidth: 0 }],
  } : null, [data])

  if (error) return <div className="container section"><div className="form-error">{error}</div></div>
  if (!data) return <div className="container section"><Loading label="Loading impact data…" /></div>

  const totals = data.totals
  const cards = [
    ['Total donations', totals.total_donations],
    ['Quantity redistributed', `${Number(totals.waste_diverted_kg).toLocaleString()} kg`],
    ['Completed pickups', totals.completed_pickups],
    ['Active donors', totals.active_donors],
    ['Partner NGOs', totals.partner_ngos],
    ['Estimated meals', totals.estimated_meals],
  ]
  const mapMarkers = data.geography.map((g, i) => ({ lat: g.lat, lon: g.lon, label: `${g.count} listing${g.count === 1 ? '' : 's'}`, sublabel: g.demo_count ? 'Includes demo locations' : 'Donor-supplied coordinates', color: g.demo_count ? palette.orange : palette.forest, id: i }))

  return (
    <>
      <section className="page-hero"><div className="container">
        <div className="eyebrow">Our impact</div>
        <h1>Transparent by design.</h1>
        <p>Every figure below is calculated from ShareSphere database records. Estimated metrics are explained, not presented as verified facts.</p>
        {data.demo_data && <span className="demo-pill" style={{ marginTop: 14, display: 'inline-flex' }}>Includes labelled demo data</span>}
      </div></section>
      <section className="section-sm">
        <div className="container">
          <div className="dash-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {cards.map(([label, value]) => <div className="stat-card" key={label}><div className="stat-number">{value?.toLocaleString?.() ?? value}</div><div className="stat-name">{label}</div></div>)}
          </div>
          <div className="grid grid-2" style={{ marginTop: 24 }}>
            <div className="chart-box"><h4>Monthly activity</h4><Chart type="line" data={monthly} /></div>
            <div className="chart-box"><h4>Donations by category</h4><Chart type="doughnut" data={categories} options={{ cutout: '65%' }} /></div>
          </div>
          <div className="grid grid-2" style={{ marginTop: 24 }}>
            <div>
              <h3>Geographic distribution</h3>
              <p className="small muted">Locations come only from coordinates supplied in listings. Clustered to one decimal place.</p>
              <MapView className="map-small" markers={mapMarkers} />
              <p className="map-note">Map tiles © OpenStreetMap contributors.</p>
            </div>
            <div className="method-box" id="methodology">
              <h3>How we calculate impact</h3>
              <ul style={{ paddingLeft: 18 }}>
                {Object.entries(data.methodology).map(([key, text]) => <li key={key}><strong>{key.replaceAll('_', ' ')}:</strong> {text}</li>)}
              </ul>
              <p className="small" style={{ marginBottom: 0 }}><Info size={14} /> We do not claim verified carbon savings. "Estimated meals" is a planning figure based on an explicit assumption.</p>
            </div>
          </div>
        </div>
      </section>
      <section className="section-sm section-white"><div className="container center"><h2>Want to contribute to these numbers?</h2><p className="lead">List surplus food or join as a verified community organization.</p><div className="row" style={{ justifyContent: 'center' }}><Link className="btn btn-primary" to="/register">Join ShareSphere</Link><Link className="btn btn-secondary" to="/explore">Explore donations</Link></div></div></section>
    </>
  )
}
