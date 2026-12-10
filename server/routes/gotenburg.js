const { config } = require('../config')
const gotenburgUri = config.gotenburg.uri
// MAX_PAYLOAD_BYTES will need to be higher
// this is JUST enough to get a specific example to work
// but first we need to calculate a sensible upper limit
const MAX_PAYLOAD_BYTES = 4000000

module.exports = [
  {
    method: 'POST',
    path: '/gotenburg',
    options: {
      description: 'gotenburg server proxy',
      payload: {
        maxBytes: MAX_PAYLOAD_BYTES
      },
      handler: {
        proxy: {
          uri: `${gotenburgUri}/forms/chromium/convert/html`,
          passThrough: true
        },
      }
    }
  }
]
