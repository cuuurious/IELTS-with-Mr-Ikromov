import { useEffect, useState } from 'react'
import { PORT_RE, nativeContent } from '../../lib/nativePages'

/** The site's own version of a page with a script of its own: { state: 'checking' | 'on' | 'off', port }. */
export default function usePort(url) {
  const [found, setFound] = useState({ state: PORT_RE.test(url || '') ? 'checking' : 'off', port: null })
  useEffect(() => {
    if (!PORT_RE.test(url || '')) return undefined
    let live = true
    nativeContent(url).then((c) => live && setFound(c?.kind === 'port' ? { state: 'on', port: c } : { state: 'off', port: null }))
    return () => {
      live = false
    }
  }, [url])
  return found
}
