describe('config', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
  })

  afterEach(() => {
    process.env = originalEnv
    jest.resetModules()
  })

  it('parses debugFilter from PROXY_DEBUG_FILTER when set', () => {
    const { buildConfig } = require('./index')

    const { debugFilter } = buildConfig({ PROXY_DEBUG_FILTER: '["os-place","esri-token"]' })

    expect(debugFilter).toEqual(['os-place', 'esri-token'])
  })

  it('defaults debugFilter to all values when PROXY_DEBUG_FILTER is not set', () => {
    const { buildConfig } = require('./index')

    const { debugFilter } = buildConfig({})

    expect(debugFilter).toEqual(['os-place', 'os-raster-tiles', 'os-vector-tiles', 'esri-service', 'esri-tiles', 'esri-token'])
  })

  it('throws when proxy configuration is invalid', () => {
    const { validateConfig } = require('./index')

    expect(() => validateConfig({
      ...process.env,
      agolClientId: undefined
    })).toThrow('Proxy environment configuration is invalid')
  })
})
