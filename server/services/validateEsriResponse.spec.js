const { scrubTokenFromBody, validateEsriResponse, readBody } = require('./validateEsriResponse')

// Helper to create a chainable mock response object
const createMockResponse = () => ({
  _body: null,
  _statusCode: 200,
  _headers: {},
  code (statusCode) {
    this._statusCode = statusCode
    return this
  },
  passThrough (flag) {
    return this
  },
  header (name, value) {
    this._headers[name] = value
    return this
  },
  get body () {
    return this._body
  }
})

// Helper to create hapi response handler mock
const createHapiMock = (mockResponse) => ({
  response (body) {
    mockResponse._body = body
    return mockResponse
  }
})

// Helper to create async iterable response with given content
const createAsyncIterableRes = (contentType, body, statusCode = 200) => ({
  headers: { 'content-type': contentType },
  statusCode,
  [Symbol.asyncIterator]: async function * () {
    yield Buffer.from(body)
  }
})

describe('validateEsriResponse', () => {
  describe('scrubTokenFromBody', () => {
    it('scrubs token from response body', () => {
      const body = '{"data":"test","token":"secret-token-123"}'
      const token = 'secret-token-123'

      const result = scrubTokenFromBody(body, token)

      expect(result).toContain('REDACTED')
      expect(result).not.toContain('secret-token-123')
    })

    it('handles multiple occurrences of token', () => {
      const body = 'token: secret, next token: secret, final: secret'
      const token = 'secret'

      const result = scrubTokenFromBody(body, token)

      expect(result.match(/REDACTED/g).length).toBe(3)
    })

    it('handles undefined token gracefully', () => {
      const body = '{"data":"test"}'

      const result = scrubTokenFromBody(body, undefined)

      expect(result).toBe(body)
    })
  })

  describe('validateEsriResponse', () => {
    it('should be defined', () => {
      expect(validateEsriResponse).toBeDefined()
    })

    it('should throw an error if called with an error', async () => {
      const err = new Error('Test error')

      await expect(validateEsriResponse(err, {}, {}, {})).rejects.toThrow('Test error')
    })

    it('should reject HTML responses', async () => {
      const res = { headers: { 'content-type': 'text/html' }, statusCode: 200 }

      await expect(validateEsriResponse(null, res, { path: '/test' }, {}))
        .rejects.toThrow('Invalid response format from upstream service')
    })

    it.each([
      ['application/json'],
      ['application/json;charset=utf-8']
    ])('should allow non-HTML responses with content-type %s', async (contentType) => {
      const mockResponse = createMockResponse()
      const h = createHapiMock(mockResponse)
      const res = createAsyncIterableRes(contentType, JSON.stringify({ data: 'test' }))

      const result = await validateEsriResponse(null, res, { path: '/test' }, h)

      expect(result).toBeDefined()
      expect(result._statusCode).toBe(200)
    })

    it('should redact tokens while keeping JSON valid', async () => {
      const mockResponse = createMockResponse()
      const h = createHapiMock(mockResponse)
      const payload = { token: 'abc.def-1', url: 'https://x/y?f=json&token=abc.def-1', n: 1 }
      const res = createAsyncIterableRes('application/json', JSON.stringify(payload))

      const result = await validateEsriResponse(null, res, { path: '/test' }, h)

      const parsed = JSON.parse(result.body)
      expect(parsed.token).toBe('REDACTED')
      expect(parsed.url).toBe('https://x/y?f=json&token=REDACTED')
      expect(parsed.n).toBe(1)
    })

    it.each(['gzip', 'deflate', 'br'])('should decode %s compressed JSON responses', async (encoding) => {
      const zlib = require('zlib')
      const compress = { gzip: zlib.gzipSync, deflate: zlib.deflateSync, br: zlib.brotliCompressSync }[encoding]
      const mockResponse = createMockResponse()
      const h = createHapiMock(mockResponse)
      const res = createAsyncIterableRes('application/json', '')
      res.headers['content-encoding'] = encoding
      res[Symbol.asyncIterator] = async function * () { yield compress(JSON.stringify({ data: 'test' })) }

      const result = await validateEsriResponse(null, res, { path: '/test' }, h)

      expect(JSON.parse(result.body)).toEqual({ data: 'test' })
    })

    it('should console.warn for unexpected content types', async () => {
      const mockResponse = createMockResponse()
      const h = createHapiMock(mockResponse)
      const res = createAsyncIterableRes('application/xml', JSON.stringify({ data: 'test' }))

      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {})
      await validateEsriResponse(null, res, { path: '/test' }, h)
      expect(consoleWarnSpy).toHaveBeenCalled()
      consoleWarnSpy.mockRestore()
    })

    it('should scrub tokens from JSON responses', async () => {
      const jsonBody = JSON.stringify({
        currentVersion: 10.81,
        name: 'Flood_Zones_2_and_3_Rivers_and_Sea_NON_PRODUCTION',
        token: 'secret-token-123-abc'
      })

      const mockResponse = createMockResponse()
      const h = createHapiMock(mockResponse)
      const res = createAsyncIterableRes('application/json', jsonBody)

      const result = await validateEsriResponse(null, res, { path: '/test' }, h)

      expect(result._body).not.toContain('secret-token-123-abc')
      expect(result._body).toContain('REDACTED')
    })

    it('should handle missing content-type header with empty string fallback', async () => {
      const mockResponse = createMockResponse()
      const h = createHapiMock(mockResponse)
      const res = {
        headers: {},
        statusCode: 200,
        [Symbol.asyncIterator]: async function * () {
          yield Buffer.from(JSON.stringify({ data: 'test' }))
        }
      }

      const result = await validateEsriResponse(null, res, { path: '/test' }, h)

      expect(result).toBeDefined()
      expect(result._statusCode).toBe(200)
    })

    it('should handle errors when reading JSON response body', async () => {
      const mockResponse = createMockResponse()
      const h = createHapiMock(mockResponse)

      // Create a response that throws when iterated
      const res = {
        headers: { 'content-type': 'application/json' },
        statusCode: 200,
        [Symbol.asyncIterator]: async function * () {
          throw new Error('Stream read error')
        }
      }

      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      const result = await validateEsriResponse(null, res, { path: '/test' }, h)

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'validateEsriResponse: error processing response',
        expect.any(Error)
      )
      expect(result).toBeDefined()
      consoleErrorSpy.mockRestore()
    })
  })

  describe('readBody', () => {
    it('reads the body from a stream', async () => {
      const { Readable } = require('stream')
      const body = 'test body'
      const stream = Readable.from([body])

      const result = await readBody(stream)

      expect(result).toBe(body)
    })
  })
})
