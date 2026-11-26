import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

export function useApi(path, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(() => {
    if (!path) { setLoading(false); return Promise.resolve(null) }
    setLoading(true)
    return api(path).then((res) => {
      setData(res.data ?? res)
      setError('')
      setLoading(false)
      return res
    }).catch((err) => {
      setError(err.message)
      setLoading(false)
      return null
    })
  }, [path])

  useEffect(() => { reload() }, [reload, ...deps]) // eslint-disable-line react-hooks/exhaustive-deps

  return { data, loading, error, reload, setData }
}
