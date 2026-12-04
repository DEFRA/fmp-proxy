const Boom = require('@hapi/boom')

// Read-only operations only: service metadata, layer metadata, queries and tile/resource fetches.
// Anything else (uploads, exportTiles, jobs, calculate, edits, definition updates, admin) is refused.
const FEATURE_SERVICE_PATHS = [
  /^$/,
  /^FeatureServer(\/\d+)?$/,
  /^FeatureServer\/\d+\/(query|queryRelatedRecords)$/
]

const VECTOR_TILE_PATHS = [
  /^$/,
  /^(tile|resources|styles)(\/[\w.\-@]+)*$/,
  /^tilemap(\/\d+){3,5}$/
]

const TILE_PATH_PREFIX = 'tile/'

const isAllowedEsriPath = (allowedPaths, path) => allowedPaths.some(pattern => pattern.test(path))

// With no f parameter ArcGIS answers with its HTML directory page, which embeds the access token in its links.
// Additionally, f=pbf should only be allowed on actual tile requests (/tile/...), not on service root or resources.
const restrictEsriOperations = (allowedPaths) => (request, h) => {
  const path = request.params.path || ''
  if (!isAllowedEsriPath(allowedPaths, path)) {
    throw Boom.notFound('Unsupported operation')
  }

  const format = request.query.f
  const isTilePath = path.startsWith(TILE_PATH_PREFIX)

  // For vector tiles, restrict pbf format to actual tile requests only.
  // This prevents ArcGIS returning HTML Services Directory pages containing embedded tokens.
  if (allowedPaths === VECTOR_TILE_PATHS && format === 'pbf' && !isTilePath) {
    throw Boom.badRequest('Format pbf only allowed for tile requests')
  }

  if (format === undefined && !isTilePath) {
    request.query.f = 'json'
  }
  return h.continue
}

module.exports = {
  restrictEsriOperations,
  isAllowedEsriPath,
  FEATURE_SERVICE_PATHS,
  VECTOR_TILE_PATHS
}
