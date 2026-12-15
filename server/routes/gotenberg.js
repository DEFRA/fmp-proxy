const { config } = require('../config')
const gotenbergUri = config.gotenberg.uri
const MAX_PAYLOAD_BYTES = 40000000
const HTTP_BAD_REQUEST = 400
const targetUri = `${gotenbergUri}/forms/chromium/convert/html`

const handleUpstreamResponse = (err, res) => {
  if (err) {
    console.log('gotenberg: upstream error', { uri: targetUri, message: err.message, code: err.code })
    throw err
  }
  if (res.statusCode >= HTTP_BAD_REQUEST) {
    console.log('gotenberg: upstream returned an error status', {
      uri: targetUri,
      statusCode: res.statusCode,
      contentType: res.headers?.['content-type']
    })
  }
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
      handler: {
        proxy: {
          uri: targetUri,
          passThrough: true,
          onResponse: handleUpstreamResponse
        }
      }
    }
  }
]
