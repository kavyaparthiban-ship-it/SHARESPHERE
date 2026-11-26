import { useEffect, useRef } from 'react'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Tooltip, Legend, Filler,
  LineController, BarController, DoughnutController,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler, LineController, BarController, DoughnutController)

export const palette = { forest: '#245C45', deep: '#173D30', sage: '#DCE8DF', orange: '#E9A15B', charcoal: '#252925', muted: '#777C76' }

export default function Chart({ type, data, options = {} }) {
  const canvas = useRef(null)
  const instance = useRef(null)

  useEffect(() => {
    if (!canvas.current) return
    instance.current = new ChartJS(canvas.current, {
      type,
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: palette.charcoal, usePointStyle: true, boxWidth: 8, font: { family: 'Inter', size: 12 } } } },
        scales: type === 'doughnut' ? {} : {
          x: { grid: { display: false }, ticks: { color: palette.muted, font: { family: 'Inter', size: 11 } } },
          y: { beginAtZero: true, grid: { color: '#E5E5DE' }, ticks: { color: palette.muted, font: { family: 'Inter', size: 11 } } },
        },
        ...options,
      },
    })
    return () => { instance.current?.destroy(); instance.current = null }
  }, [type, data, options])

  return <canvas ref={canvas} />
}
