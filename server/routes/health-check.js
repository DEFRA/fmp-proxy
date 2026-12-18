const GIT_REVISION_LENGTH = 7

module.exports = {
  method: 'GET',
  path: '/health-check',
  options: {
    description: 'Health endpoint for fmp-proxy',
    auth: false,
    handler: () => {
      // Required at run time so unit tests can mock it
      const { version, revision } = require('../../version')
      return {
        ok: true,
        service: 'fmp-proxy',
        version,
        revision: revision.substring(0, GIT_REVISION_LENGTH)
      }
    }
  }
}
