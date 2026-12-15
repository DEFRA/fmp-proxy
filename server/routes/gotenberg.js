const { config } = require('../config')
const gotenbergUri = config.gotenberg.uri
const MAX_PAYLOAD_BYTES = 40000000
const targetUri = `${gotenbergUri}/forms/chromium/convert/html`

const logRequestReceived = (request, h) => {
  console.log('gotenberg: request received', {
    method: request.method,
    path: request.path,
    contentType: request.headers['content-type'],
    contentLength: request.headers['content-length'],
    hasFmpCookie: Boolean(request.state?.fmp),
    origin: request.headers.origin,
    forwardedFor: request.headers['x-forwarded-for']
  })
  request.app.timing = { receivedAt: Date.now() }
  return h.continue
}

const markPayloadParsed = (request, h) => {
  request.app.timing.payloadParsedAt = Date.now()
  return h.continue
}

const logUpstreamRequest = (req) => {
  console.log('gotenberg: forwarding to upstream', { method: req.method, uri: targetUri })
}

const parseClientTimings = (header) => {
  try {
    return header ? JSON.parse(header) : undefined
  } catch {
    return undefined
  }
}

const addTimings = (request, h) => {
  const timing = request.app.timing
  const response = request.response
  if (!timing || !response || response.isBoom || !response.header) {
    return h.continue
  }
  const now = Date.now()
  const proxyTimings = {
    // time for the proxy to receive the full request body from the client
    payloadReceiveMs: timing.payloadParsedAt - timing.receivedAt,
    // time from payload parsed to gotenberg responding with headers
    gotenbergMs: timing.upstreamRespondedAt && (timing.upstreamRespondedAt - timing.payloadParsedAt),
    proxyTotalMs: now - timing.receivedAt
  }
  const clientTimings = parseClientTimings(request.headers['x-client-timings'])
  console.log('gotenberg: timings', { proxyTimings, clientTimings })
  response.header('X-Proxy-Timings', JSON.stringify(proxyTimings))
  response.header('Access-Control-Expose-Headers', 'X-Proxy-Timings')
  return h.continue
}

const handleUpstreamResponse = (err, res, request, h) => {
  if (err) {
    console.log('gotenberg: upstream error', { uri: targetUri, message: err.message, code: err.code })
    throw err
  }
  request.app.timing.upstreamRespondedAt = Date.now()
  console.log('gotenberg: upstream responded', {
    uri: targetUri,
    statusCode: res.statusCode,
    contentType: res.headers?.['content-type']
  })
  return res
}

module.exports = [
  {
    method: 'POST',
    path: '/gotenberg',
    options: {
      description: 'gotenberg server proxy',
      payload: {
        maxBytes: MAX_PAYLOAD_BYTES
      },
      ext: {
        onPreAuth: { method: logRequestReceived },
        onPreHandler: { method: markPayloadParsed },
        onPreResponse: { method: addTimings }
      },
      handler: {
        proxy: {
          uri: targetUri,
          passThrough: true,
          onRequest: logUpstreamRequest,
          onResponse: handleUpstreamResponse
        }
      }
    }
  }
]
