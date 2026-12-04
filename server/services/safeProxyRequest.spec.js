const { isSafePath, safeProxyRequest } = require('./safeProxyRequest')

describe('isSafePath', () => {
  it.each(['', undefined, 'FeatureServer/0/query', 'tile/1/2/3.pbf', 'a..b/c', 'resources/sprites/sprite@2x.json'])('allows %s', (path) => {
    expect(isSafePath(path)).toBe(true)
  })

  it.each(['../x', 'a/../x', '..\t/x', '..\n/x', '/x', '//host/x', 'https://host', 'a\\b', 'a?b', 'a#b'])('rejects %j', (path) => {
    expect(isSafePath(path)).toBe(false)
  })
})

describe('safeProxyRequest query handling', () => {
  const h = { continue: Symbol('continue') }
  const run = (query) => {
    const request = { params: {}, query: { ...query }, headers: {} }
    const result = safeProxyRequest(request, h)
    return { request, result }
  }

  it('rejects a differently cased format parameter', () => {
    expect(() => run({ F: 'pbf' })).toThrow('Unsupported format')
  })

  it('strips token whatever its casing', () => {
    const { request, result } = run({ token: 'a', Token: 'b', TOKEN: 'c', v: '1' })

    expect(result).toBe(h.continue)
    expect(request.query).toEqual({ v: '1' })
  })
})
