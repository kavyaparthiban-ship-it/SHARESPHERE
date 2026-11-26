import { useEffect, useMemo, useState } from 'react'
import { List, Map as MapIcon, Search, SlidersHorizontal } from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../context/AppContext'
import DonationCard from '../components/DonationCard'
import MapView from '../components/MapView'
import { EmptyState, Pagination, SkeletonCards } from '../components/UI'

const categories = ['All categories', 'Cooked Meals', 'Fruits', 'Vegetables', 'Bakery', 'Packaged Food', 'Dairy', 'Other']
const foodTypes = ['All food types', 'vegetarian', 'non-vegetarian', 'vegan']

const initial = { q: '', category: '', location: '', lat: '', lon: '', distance: '', deadline: '', min_quantity: '', food_type: '', sort: 'newest' }

export default function Explore() {
  const { organization } = useAuth()
  const [filters, setFilters] = useState(initial)
  const [page, setPage] = useState(1)
  const [view, setView] = useState('list')
  const [items, setItems] = useState(null)
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 })
  const [demo, setDemo] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const query = useMemo(() => {
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value) })
    params.set('page', String(page))
    params.set('per_page', '12')
    return params.toString()
  }, [filters, page])

  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    api(`/donations?${query}`).then((res) => {
      if (!active) return
      setItems(res.data); setMeta(res.pagination); setDemo(res.demo_data); setLoading(false)
    }).catch((err) => { if (active) { setError(err.message); setLoading(false) } })
    return () => { active = false }
  }, [query])

  const set = (key) => (e) => { setFilters({ ...filters, [key]: e.target.value }); setPage(1) }
  const useSavedLocation = () => {
    if (!organization?.latitude || !organization?.longitude) return
    setFilters({ ...filters, lat: organization.latitude, lon: organization.longitude, distance: filters.distance || '25' })
    setPage(1)
  }
  const markers = (items || []).map((item) => ({ lat: item.latitude, lon: item.longitude, label: item.title, sublabel: `${item.remaining_quantity} ${item.unit} · ${item.address}`, color: item.is_demo ? '#E9A15B' : '#245C45' }))

  return (
    <>
      <section className="page-hero"><div className="container">
        <div className="eyebrow">Explore donations</div>
        <h1>Find surplus food near you.</h1>
        <p>Search live listings by category, location, pickup deadline and quantity. Distances are calculated only when coordinates are provided.</p>
      </div></section>
      <div className="container">
        <div className="filter-bar">
          <div className="filter-grid">
            <div className="field"><label htmlFor="q">Search donations</label><input id="q" type="search" value={filters.q} onChange={set('q')} placeholder="e.g. bread, vegetables, meals" /></div>
            <div className="field"><label htmlFor="category">Category</label><select id="category" value={filters.category} onChange={set('category')}>{categories.map((c) => <option key={c} value={c === 'All categories' ? '' : c}>{c}</option>)}</select></div>
            <div className="field"><label htmlFor="food_type">Food type</label><select id="food_type" value={filters.food_type} onChange={set('food_type')}>{foodTypes.map((c) => <option key={c} value={c === 'All food types' ? '' : c}>{c}</option>)}</select></div>
            <div className="field"><label htmlFor="location">Location</label><input id="location" value={filters.location} onChange={set('location')} placeholder="City or address" /></div>
            <div className="field"><label htmlFor="deadline">Pickup deadline</label><select id="deadline" value={filters.deadline} onChange={set('deadline')}><option value="">Any time</option><option value="today">Next 24 hours</option><option value="week">Next 7 days</option></select></div>
            <div className="field"><label htmlFor="sort">Sort by</label><select id="sort" value={filters.sort} onChange={set('sort')}><option value="newest">Newest first</option><option value="nearest">Nearest first</option><option value="urgency">Most urgent</option></select></div>
            <div className="field"><label htmlFor="min_quantity">Min quantity</label><input id="min_quantity" type="number" min="0" value={filters.min_quantity} onChange={set('min_quantity')} placeholder="e.g. 10" /></div>
            <div className="field"><label htmlFor="lat">Latitude</label><input id="lat" type="number" step="any" value={filters.lat} onChange={set('lat')} placeholder="45.5152" /></div>
            <div className="field"><label htmlFor="lon">Longitude</label><input id="lon" type="number" step="any" value={filters.lon} onChange={set('lon')} placeholder="-122.6784" /></div>
            <div className="field"><label htmlFor="distance">Distance (km)</label><input id="distance" type="number" min="1" value={filters.distance} onChange={set('distance')} placeholder="e.g. 10" /></div>
          </div>
          <div className="row wrap" style={{ marginTop: 14, justifyContent: 'space-between' }}>
            <div className="row wrap small muted"><SlidersHorizontal size={15} /> {organization?.latitude ? <button className="btn btn-ghost btn-sm" type="button" onClick={useSavedLocation}>Use my saved location</button> : <span>Add coordinates to calculate distance.</span>}</div>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => { setFilters(initial); setPage(1) }}>Clear filters</button>
          </div>
        </div>

        <div className="results-bar">
          <div><strong>{meta.total}</strong> <span className="muted">donation{meta.total === 1 ? '' : 's'} found</span>{demo && <span className="tag tag-outline" style={{ marginLeft: 10 }}>Includes demo listings</span>}</div>
          <div className="view-toggle" role="group" aria-label="View mode">
            <button type="button" className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}><List size={15} /> List</button>
            <button type="button" className={view === 'map' ? 'active' : ''} onClick={() => setView('map')}><MapIcon size={15} /> Map</button>
          </div>
        </div>

        {error && <div className="form-error">{error}</div>}
        {loading ? <SkeletonCards count={6} /> : !items?.length ? (
          <div className="card"><EmptyState title="No donations match these filters" message="Try widening your distance, clearing the search or checking back soon." action={<button className="btn btn-primary" type="button" onClick={() => { setFilters(initial); setPage(1) }}>Clear filters</button>} /></div>
        ) : view === 'list' ? (
          <div className="donation-grid">{items.map((item) => <DonationCard key={item.id} item={item} />)}</div>
        ) : (
          <div>
            <MapView markers={markers} center={organization?.latitude ? { lat: organization.latitude, lon: organization.longitude } : undefined} />
            <p className="map-note">Showing listings on the current page. Map tiles © OpenStreetMap contributors. Orange markers indicate labelled demo listings.</p>
            <div className="grid grid-3" style={{ marginTop: 20 }}>{items.map((item) => <DonationCard key={item.id} item={item} />)}</div>
          </div>
        )}
        {!loading && <Pagination page={meta.page} pages={meta.pages} onPage={setPage} />}
      </div>
    </>
  )
}
