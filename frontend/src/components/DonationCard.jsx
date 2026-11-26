import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock3, MapPin, Package } from 'lucide-react'
import { formatDate, isUrgent } from '../api'
import { StatusTag } from './UI'

export default function DonationCard({ item }) {
  const image = item.images?.[0] || '/images/community.jpg'
  return (
    <article className="donation-card">
      <div style={{ position: 'relative' }}>
        <img className="donation-image" src={image} alt={item.title} loading="lazy" />
        <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className="tag">{item.category}</span>
          {item.is_demo ? <span className="tag tag-outline">Demo</span> : null}
        </div>
      </div>
      <div className="donation-body">
        <div className="donation-title">{item.title}</div>
        <div className="muted tiny">by {item.donor_name || item.donor_organization || 'Community donor'}</div>
        <div className="row wrap" style={{ gap: 14 }}>
          <span className="meta-row"><Package size={14} /> {item.remaining_quantity} {item.unit}</span>
          <span className="meta-row">{item.food_type === 'non-vegetarian' ? 'Non-vegetarian' : item.food_type === 'vegan' ? 'Vegan' : 'Vegetarian'}</span>
        </div>
        <div className={`meta-row ${isUrgent(item.pickup_deadline) ? 'tag-urgent' : ''}`} style={{ borderRadius: 6, padding: isUrgent(item.pickup_deadline) ? '2px 6px' : 0, width: 'fit-content' }}>
          <Clock3 size={14} /> Pickup by {formatDate(item.pickup_deadline)}
        </div>
        <div className="meta-row"><MapPin size={14} /> {item.address}{item.distance_km != null ? ` · ${item.distance_km} km away` : ''}</div>
        <div className="row wrap" style={{ gap: 6, marginTop: 4 }}>
          <StatusTag status={item.status} />
          {item.match?.score != null && <span className="tag tag-urgent">Match {item.match.score}/100</span>}
        </div>
        <div className="donation-footer">
          <span className="tiny muted">{item.request_count != null ? `${item.request_count} request${item.request_count === 1 ? '' : 's'}` : 'Available now'}</span>
          <Link className="btn btn-secondary btn-sm" to={`/donations/${item.id}`}>View Details <ArrowUpRight size={14} /></Link>
        </div>
      </div>
    </article>
  )
}
