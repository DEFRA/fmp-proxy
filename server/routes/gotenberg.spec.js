jest.mock('../config', () => ({ config: { gotenberg: { uri: 'http://gotenberg.test' } } }))

const [route] = require('./gotenberg')
const { proxy } = route.options.handler

describe('gotenberg route', () => {
  let logSpy

  beforeEach(() => {
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    logSpy.mockRestore()
  })

  it('defines a POST proxy to the chromium html converter', () => {
    expect(route.method).toBe('POST')
    expect(route.path).toBe('/gotenberg')
    expect(route.options.payload.maxBytes).toBe(40000000)
    expect(proxy.uri).toBe('http://gotenberg.test/forms/chromium/convert/html')
    expect(proxy.passThrough).toBe(true)
  })

  it('returns successful upstream responses without logging', () => {
    const res = { statusCode: 200, headers: {} }

    expect(proxy.onResponse(null, res)).toBe(res)
    expect(logSpy).not.toHaveBeenCalled()
  })

  it('logs and rethrows upstream errors', () => {
    const err = Object.assign(new Error('boom'), { code: 'ECONNREFUSED' })

    expect(() => proxy.onResponse(err, {})).toThrow(err)
    expect(logSpy).toHaveBeenCalledWith('gotenberg: upstream error', {
      uri: proxy.uri,
      message: 'boom',
      code: 'ECONNREFUSED'
    })
  })

  it('logs and returns error status responses', () => {
    const res = { statusCode: 500, headers: { 'content-type': 'text/plain' } }

    expect(proxy.onResponse(null, res)).toBe(res)
    expect(logSpy).toHaveBeenCalledWith('gotenberg: upstream returned an error status', {
      uri: proxy.uri,
      statusCode: 500,
      contentType: 'text/plain'
    })
  })

  it('handles error responses without headers', () => {
    const res = { statusCode: 400 }

    expect(proxy.onResponse(null, res)).toBe(res)
    expect(logSpy.mock.calls[0][1].contentType).toBeUndefined()
  })
})
