const Boom = require('@hapi/boom')

const ALLOWED_FORMATS = new Set(['json', 'pjson', 'pbf'])
const CREDENTIAL_HEADERS = ['authorization', 'x-esri-authorization']
// Visitor cookies and client attribution headers must not be passed on to the upstream provider
const NON_FORWARDED_HEADERS = [
  'cookie', 'x-forwarded-host', 'x-real-ip', 'true-client-ip', 'client-ip', 'cf-connecting-ip',
  'forwarded', 'x-originating-ip', 'x-client-ip', 'x-forwarded-for', 'x-forwarded-proto', 'x-forwarded-port', 'via'
]

// hapi has already percent-decoded params.path, so anything dangerous is visible here
// eslint-disable-next-line no-control-regex
const UNSAFE_PATH = /(^|[\\/])\.\.?([\\/]|$)|[\u0000-\u001f\u007f\\:?#]|\/\/|^\//

const isSafePath = (path) => !path || !UNSAFE_PATH.test(path)

// Rejects traversal, absolute/scheme-relative destinations and control characters in the path
// Rejects html (or any unexpected) response formats, as upstream html pages embed the token in links
// Rejects differently cased variants of the f parameter
// Removes caller supplied credentials (any casing of token) so only the server-side ones are ever sent upstream
const safeProxyRequest = (request, h) => {
  if (!isSafePath(request.params.path)) {
    throw Boom.badRequest('Invalid path')
  }

  // The upstream may treat parameter names case-insensitively, so F=pbf must not slip past the f checks
  const queryKeys = Object.keys(request.query)
  if (queryKeys.some(key => key !== 'f' && key.toLowerCase() === 'f')) {
    throw Boom.badRequest('Unsupported format')
  }

  const format = request.query.f
  if (format !== undefined && !ALLOWED_FORMATS.has(format)) {
    throw Boom.badRequest('Unsupported format')
  }

  [...CREDENTIAL_HEADERS, ...NON_FORWARDED_HEADERS].forEach(header => delete request.headers[header])
  queryKeys.filter(key => key.toLowerCase() === 'token').forEach(key => delete request.query[key])

  return h.continue
}

module.exports = { safeProxyRequest, isSafePath }
