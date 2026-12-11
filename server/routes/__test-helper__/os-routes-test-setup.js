/**
 * Shared test setup for OS (Ordnance Survey) route tests
 * Configures environment variables and mocks required for testing OS API proxy routes
 */

const mockServer = require('./createMockServer')
const HTTP_STATUS_CODES = require('./HTTP_STATUS_CODES.json')

const setupOsRouteTests = () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()

    // Mock dotenv to prevent loading from .env file
    jest.doMock('dotenv', () => ({
      config: jest.fn()
    }))
  })

  afterEach(() => {
    process.env = originalEnv
    jest.restoreAllMocks()
  })

  return originalEnv
}

module.exports = {
  setupOsRouteTests,
  createMockServer: mockServer.createMockServer,
  HTTP_STATUS_CODES
}
