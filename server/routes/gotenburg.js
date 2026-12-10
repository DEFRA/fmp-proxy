const { config } = require('../config')
const gotenburgUri = config.gotenburg.uri

module.exports = [
  {
    method: 'POST',
    path: '/gotenburg',
    options: {
      description: 'gotenburg server proxy',
      payload: {
        maxBytes: 3871711 // needs to be higher - this is JUST enough to get a specific example to work
      },
      handler: {
        proxy: {
          // TODO: add this path to the config
          uri: `${gotenburgUri}/forms/chromium/convert/html`,
          passThrough: true
        },
      }
    }
  }
]
