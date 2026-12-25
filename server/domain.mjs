export const primaryOrigin = 'https://viewx.us'
export const previousHost = 'onemillionpersona.boardx.workers.dev'

// Preserve the old origin only for the SPA with an existing browser workspace.
// Other pages can move permanently. Never forward credential-bearing API requests.
export function redirectPage(req, url) {
  const legacy = url.hostname === previousHost
  if (!legacy && url.hostname !== 'viewx.us') return null
  if (url.pathname.startsWith('/api/') || !['GET','HEAD'].includes(req.method)) return null
  if (url.protocol === 'https:') {
    if (!legacy) return null
    if (url.pathname === '/' && /(?:^|;\s*)__Host-wx=[wg]\./.test(req.headers.get('cookie') || '')) return null
  }
  // Concatenation keeps the destination host fixed even for paths beginning with //.
  return new Response(null, {status:308, headers:{
    location:primaryOrigin + url.pathname + url.search,
    'cache-control':'private, no-store', vary:'Cookie'
  }})
}
