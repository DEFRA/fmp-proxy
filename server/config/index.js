require('./environment')
const Joi = require('joi')

const debugFilterValues = ['os-place', 'os-raster-tiles', 'os-vector-tiles', 'esri-service', 'esri-tiles', 'esri-token']

const tokenDurationInMinutes = 7200
const defaultPort = 3000

const schema = Joi.object({
  port: Joi.number().integer().min(1).max(65535).default(3005),
  env: Joi.string().required().valid('local', 'development', 'test', 'pre-prod', 'prod'),
  proxyPublicKey: Joi.string().min(1).required(),
  debug: Joi.boolean().default(false),
  debugFilter: Joi.array().items(Joi.string().valid(...debugFilterValues)),
  gotenburg: Joi.object({
    uri: Joi.string().uri().required()
  }).required(),
  agol: Joi.object({
    clientId: Joi.string().min(3).required(),
    clientSecret: Joi.string().min(3).required(),
    serviceId: Joi.string().min(3).required(),
    serviceUrl: Joi.string().uri().required(),
    vectorTileUrl: Joi.string().uri().required(),
    tokenDurationInMinutes: Joi.number().integer().min(1)
  }).required(),
  ordnanceSurvey: Joi.object({
    osGetCapabilitiesUrl: Joi.string().required().allow(''),
    osMapsUrl: Joi.string().uri().required(),
    osNamesUrl: Joi.string().uri().required(),
    osClientId: Joi.string().min(3).required(),
    osClientSecret: Joi.string().min(3).required(),
    tokenUrl: Joi.string().uri()
  }).required()
})

const buildConfig = (env = process.env) => {
  const agolServiceId = env.agolServiceId
  const debugFilter = env.PROXY_DEBUG_FILTER ? JSON.parse(env.PROXY_DEBUG_FILTER) : debugFilterValues

  return {
    port: env.FMPPROXYPORT || defaultPort,
    env: env.ENV,
    proxyPublicKey: env.proxyPublicKey,
    debug: env.PROXY_DEBUG === 'true',
    debugFilter,
    gotenburg: {
      uri: env.GOTENBURG_URI
    },
    agol: {
      clientId: env.agolClientId,
      clientSecret: env.agolClientSecret,
      serviceId: agolServiceId,
      serviceUrl: `https://services1.arcgis.com/${agolServiceId}/arcgis/rest/services`,
      vectorTileUrl: `https://tiles.arcgis.com/tiles/${agolServiceId}/arcgis/rest/services`,
      tokenDurationInMinutes: env.ESRI_TOKEN_DURATION_MINUTES || tokenDurationInMinutes
    },
    ordnanceSurvey: {
      osGetCapabilitiesUrl: 'SERVICE=WMTS&request=getcapabilities&VERSION=1.0.0&URL=https://flood-warning-information.service.gov.uk/',
      osMapsUrl: 'https://api.os.uk/maps/raster/v1/wmts',
      osNamesUrl: 'https://api.os.uk/search/names/v1/find?maxresults=1&query=',
      osClientId: env.ordnanceSurveyOsClientId,
      osClientSecret: env.ordnanceSurveyOsClientSecret,
      tokenUrl: 'https://api.os.uk/oauth2/token/v1'
    }
  }
}

const validateConfig = (configToValidate) => {
  const { error } = schema.validate(configToValidate, {
    abortEarly: false,
    convert: true
  })

  if (error) {
    throw new Error(`Proxy environment configuration is invalid: ${error.message}`)
  }

  return configToValidate
}

const config = validateConfig(buildConfig())

module.exports = { config, buildConfig, validateConfig }
