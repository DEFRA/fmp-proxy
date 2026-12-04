describe('config', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = {
      ...originalEnv,
      FMPPROXYPORT: '8060',
      agolClientId: 'agol-client-id',
      agolClientSecret: 'agol-client-secret',
      agolServiceId: 'test-service-id',
      ordnanceSurveyOsGetCapabilitiesUrl: 'https://api.os.uk/maps/raster/v1/wmts',
      ordnanceSurveyOsMapsUrl: 'https://api.os.uk/maps/vector/v1/vts',
      ordnanceSurveyOsNamesUrl: 'https://api.os.uk/search/names/v1/find?maxresults=1&key=test',
      ordnanceSurveyOsClientId: 'os-client-id',
      proxyPublicKey: 'test-public-key',
      ordnanceSurveyOsClientSecret: 'os-client-secret'
    }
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
