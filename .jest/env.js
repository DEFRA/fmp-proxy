const path = require('path')
const dotenv = require('dotenv')

// Test configuration comes from .env.example so specs do not need to set process.env
dotenv.config({ path: path.resolve(__dirname, '../.env.example'), override: true, quiet: true })
process.env.ENV = 'test'
