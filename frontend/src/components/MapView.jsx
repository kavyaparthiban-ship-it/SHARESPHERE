import { useEffect, useRef } from 'react'
import L from 'leaflet'

export default function MapView({ markers = [], center, zoom = 11, className = 'map-box', scrollWheelZoom = false }) {
  const node = useRef(null)
  const map = useRef(null)

  useEffect(() => {
    if (!node.current || map.current) return
    const start = center || markers.find((m) => m.lat && m.lon) || { lat: 45.5152, lon: -122.6784 }
    map.current = L.map(node.current, { scrollWheelZoom }).setView([start.lat, start.lon], zoom)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map.current)
    return () => { map.current?.remove(); map.current = null }
  }, [zoom, scrollWheelZoom]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!map.current) return
    map.current.eachLayer((layer) => { if (layer instanceof L.CircleMarker) map.current.removeLayer(layer) })
    markers.filter((m) => m.lat && m.lon).forEach((m) => {
      L.circleMarker([m.lat, m.lon], {
        radius: 8, color: '#FFFFFF', weight: 2, fillColor: m.color || '#245C45', fillOpacity: .9,
      }).bindPopup(`<strong>${m.label || 'Location'}</strong>${m.sublabel ? `<br/><span style="font-size:12px;color:#777C76">${m.sublabel}</span>` : ''}`).addTo(map.current)
    })
    if (markers.length > 1) {
      const points = markers.filter((m) => m.lat && m.lon).map((m) => [m.lat, m.lon])
      if (points.length > 1) map.current.fitBounds(L.latLngBounds(points).pad(.2))
    }
  }, [markers])

  return <div ref={node} className={className} aria-label="Map of supplied locations" />
}
