import { useCallback, useEffect, useState, type DependencyList } from 'react'

/** Jalankan fungsi async saat deps berubah; `reload` untuk memuat ulang manual. */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList = []) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)
  const [tick, setTick] = useState(0)

  // deps ditentukan pemanggil (seperti useEffect).
  const run = useCallback(fn, deps)

  useEffect(() => {
    let alive = true
    setLoading(true)
    run()
      .then((d) => {
        if (!alive) return
        setData(d)
        setError(null)
      })
      .catch((e) => alive && setError(e))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [run, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data, error, loading, reload, setData }
}
