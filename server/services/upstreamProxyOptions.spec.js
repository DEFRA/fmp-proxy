const mockWreckRequest = jest.fn()
const mockParseCacheControl = jest.fn()
jest.mock('@hapi/wreck', () => ({
  request: (...args) => mockWreckRequest(...args),
  parseCacheControl: function (...args) { return mockParseCacheControl.apply(this, args) }
}))

const https = require('node:https')
const { EventEmitter } = require('node:events')
const { upstreamProxyOptions } = require('./upstreamProxyOptions')

const createRequest = () => {
  const req = new EventEmitter()
  req.destroy = jest.fn()
  return req
}

describe('upstreamProxyOptions', () => {
  beforeEach(() => {
    mockWreckRequest.mockReset()
    mockParseCacheControl.mockReset()
  })

  describe('agent', () => {
    it('is a keep-alive https agent with a short idle timeout', () => {
      const { agent } = upstreamProxyOptions
      expect(agent).toBeInstanceOf(https.Agent)
      expect(agent.keepAlive).toBe(true)
      expect(agent.options.timeout).toBe(4000)
    })
  })

  describe('httpClient.request', () => {
    const { httpClient } = upstreamProxyOptions

    it('passes arguments to Wreck and returns its promise', () => {
      const promise = Object.assign(Promise.resolve(), { req: createRequest() })
      mockWreckRequest.mockReturnValue(promise)

      const result = httpClient.request('get', 'https://example.com', { a: 1 })

      expect(mockWreckRequest).toHaveBeenCalledWith('get', 'https://example.com', { a: 1 })
      expect(result).toBe(promise)
    })

    it('returns the promise untouched when there is no req', () => {
      const promise = Promise.resolve()
      mockWreckRequest.mockReturnValue(promise)

      expect(httpClient.request('get', 'https://example.com')).toBe(promise)
    })

    it('flags a destroy that happens before any error as a client abort', () => {
      const req = createRequest()
      const originalDestroy = req.destroy
      mockWreckRequest.mockReturnValue(Object.assign(Promise.resolve(), { req }))
      httpClient.request('get', 'https://example.com')

      const err = new Error('aborted')
      const returned = req.destroy(err)

      expect(req.clientAborted).toBe(true)
      expect(originalDestroy).toHaveBeenCalledWith(err)
      expect(returned).toBe(originalDestroy.mock.results[0].value)
    })

    it('does not flag a destroy that follows an error', () => {
      const req = createRequest()
      mockWreckRequest.mockReturnValue(Object.assign(Promise.resolve(), { req }))
      httpClient.request('get', 'https://example.com')

      req.on('error', () => {})
      req.emit('error', new Error('ECONNRESET'))
      req.destroy()

      expect(req.clientAborted).toBe(false)
    })

    it('keeps the first clientAborted value on repeated destroys', () => {
      const req = createRequest()
      mockWreckRequest.mockReturnValue(Object.assign(Promise.resolve(), { req }))
      httpClient.request('get', 'https://example.com')

      req.destroy()
      req.on('error', () => {})
      req.emit('error', new Error('late'))
      req.destroy()

      expect(req.clientAborted).toBe(true)
    })
  })

  describe('httpClient.parseCacheControl', () => {
    it('delegates to Wreck bound to Wreck', () => {
      mockParseCacheControl.mockImplementation(function () { return { thisArg: this, ok: true } })

      const result = upstreamProxyOptions.httpClient.parseCacheControl('max-age=60')

      expect(mockParseCacheControl).toHaveBeenCalledWith('max-age=60')
      expect(result.ok).toBe(true)
      expect(result.thisArg).toBe(require('@hapi/wreck'))
    })
  })
})
