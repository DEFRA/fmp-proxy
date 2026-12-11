describe('getOsToken', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
  })

  afterEach(() => {
    process.env = originalEnv
    jest.restoreAllMocks()
  })

  it('fetches a token once and reuses the cached value while valid', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({
        access_token: 'os-token-1',
        expires_in: 300
      })
    })
    global.fetch = fetchMock

    const { getOsToken, _resetCache } = require('./getOsToken')

    const firstToken = await getOsToken()
    const secondToken = await getOsToken()

    expect(firstToken).toEqual({ access_token: 'os-token-1', expires_in: 300 })
    expect(secondToken).toEqual({ access_token: 'os-token-1', expires_in: 300 })
    expect(fetchMock).toHaveBeenCalledTimes(1)

    _resetCache()
    const refreshedToken = await getOsToken()

    expect(refreshedToken).toEqual({ access_token: 'os-token-1', expires_in: 300 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('throws when the OS token request fails', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: jest.fn().mockResolvedValue('bad credentials')
    })
    global.fetch = fetchMock

    const { getOsToken } = require('./getOsToken')

    await expect(getOsToken()).rejects.toThrow('OS token request failed with 401: bad credentials')
  })
})
