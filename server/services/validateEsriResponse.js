const zlib = require('node:zlib')
const Boom = require('@hapi/boom')

// Expected content types for different response formats
const SAFE_CONTENT_TYPES = {
  json: ['application/json', 'application/x-javascript', 'text/json', 'text/x-javascript'],
  pbf: ['application/octet-stream', 'application/x-protobuf', 'application/vnd.mapbox-vector-tile'],
  image: ['image/png', 'image/jpeg', 'image/webp']
}

// Collect all safe types
const ALL_SAFE_TYPES = new Set([
  ...SAFE_CONTENT_TYPES.json,
  ...SAFE_CONTENT_TYPES.pbf,
  ...SAFE_CONTENT_TYPES.image
])

const decompress = (buffer, encoding) => {
  switch ((encoding || '').trim().toLowerCase()) {
    case 'gzip':
    case 'x-gzip':
      return zlib.gunzipSync(buffer)
    case 'deflate':
      return zlib.inflateSync(buffer)
    case 'br':
      return zlib.brotliDecompressSync(buffer)
    default:
      return buffer
  }
}

// The upstream may compress the body (accept-encoding is forwarded), so decode it before reading as text
const readBody = async (stream, encoding) => {
  const chunks = []
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk))
  }
  return decompress(Buffer.concat(chunks), encoding).toString('utf8')
}

// Scrub ArcGIS token from response body as defense-in-depth
const scrubTokenFromBody = (body, token) => {
  if (!body || !token) {
    return body
  }
  // Remove token from URLs: ...?...&token=<TOKEN>&...
  // Remove from JSON object: "token":"<TOKEN>" or token: <TOKEN>,
  const tokenPattern = new RegExp(token, 'g')
  return body.replace(tokenPattern, 'REDACTED')
}

// Validate the response from ArcGIS upstream
// This catches any HTML leaks that might contain tokens
const validateEsriResponse = async (err, res, request, h) => {
  if (err) {
    throw err
  }

  const contentType = (res.headers['content-type'] || '').toLowerCase()

  // Extract just the mime type (before semicolon)
  const mimeType = contentType.split(';')[0].trim()

  // Reject any HTML responses - they should never come from tile/feature/resource endpoints
  if (mimeType.includes('text/html') || mimeType.includes('application/xhtml')) {
    console.error('validateEsriResponse: rejected HTML response', {
      path: request.path,
      contentType: res.headers['content-type'],
      statusCode: res.statusCode
    })
    throw Boom.badGateway('Invalid response format from upstream service')
  }

  // For non-binary responses, optionally validate they're one of our expected types
  // Allow through but log if unexpected
  if (!ALL_SAFE_TYPES.has(mimeType)) {
    console.warn('validateEsriResponse: unexpected content type', {
      path: request.path,
      contentType: mimeType,
      statusCode: res.statusCode
    })
  }

  // For JSON responses, scrub any tokens as defense-in-depth
  if (mimeType.includes('json')) {
    try {
      const body = await readBody(res, res.headers['content-encoding'])
      // Get the token that was used for this request (if available from request context)
      // For now, we do general token pattern scrubbing
      const scrubbed = body
        .replace(/("token"\s*:\s*")[^"]*(")/g, '$1REDACTED$2')
        .replace(/([?&]token=)[^&"\s\\]+/g, '$1REDACTED')

      const response = h.response(scrubbed).code(res.statusCode).passThrough(true)
      response.header('content-type', res.headers['content-type'])
      return response
    } catch (e) {
      console.error('validateEsriResponse: error processing response', e)
      return h.response(res).code(res.statusCode).passThrough(true)
    }
  }

  // For binary responses (pbf, images), pass through as-is
  return h.response(res).code(res.statusCode).passThrough(true)
}

module.exports = {
  validateEsriResponse,
  scrubTokenFromBody,
  readBody
}
