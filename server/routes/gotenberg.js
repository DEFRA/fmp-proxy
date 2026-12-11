const { config } = require('../config')
const gotenbergUri = config.gotenberg.uri
// MAX_PAYLOAD_BYTES will need to be higher
// this is JUST enough to get a specific example to work
// but first we need to calculate a sensible upper limit
const MAX_PAYLOAD_BYTES = 4000000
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
  return h.continue
}

const logUpstreamRequest = (req) => {
  console.log('gotenberg: forwarding to upstream', { method: req.method, uri: targetUri })
}

const handleUpstreamResponse = (err, res, request, h) => {
  if (err) {
    console.log('gotenberg: upstream error', { uri: targetUri, message: err.message, code: err.code })
    throw err
  }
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
        onPreAuth: { method: logRequestReceived }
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
