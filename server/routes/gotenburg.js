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
          uri: 'http://localhost:3000/forms/chromium/convert/html',
          passThrough: true
        },
      }
    }
  }
]
