const {
  setupOsRouteTests,
  createMockServer,
  HTTP_STATUS_CODES
} = require('./__test-helper__/os-routes-test-setup')

jest.mock('../../version', () => ({ version: 'v1.2.3-4-gabcdef0', revision: '1234567890abcdef' }))

describe('GET /health-check', () => {
  setupOsRouteTests()

  it('returns 200 and service payload', async () => {
    const { server } = await createMockServer(require('./health-check'))

    const response = await server.inject({ method: 'GET', url: '/health-check' })

    expect(response.statusCode).toEqual(HTTP_STATUS_CODES.OK)
    expect(response.result).toEqual({
      ok: true,
      service: 'fmp-proxy',
      version: 'v1.2.3-4-gabcdef0',
      revision: '1234567'
    })

    await server.stop()
  })
})
