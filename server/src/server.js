require('dotenv').config()

const mongoose = require('mongoose')
const { createApp } = require('./app')
const { getAuthConfig } = require('./config/authConfig')

const port = process.env.PORT || 5000

async function startServer() {
  const mongoUri = process.env.MONGODB_URI

  if (!mongoUri || mongoUri.includes('<username>')) {
    throw new Error('Set MONGODB_URI in server/.env before starting the API.')
  }

  const config = getAuthConfig()
  await mongoose.connect(mongoUri)
  const app = createApp({ config })

  return app.listen(port, () => {
    console.log(`FixFlow API listening on port ${port}`)
  })
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Unable to start FixFlow API: ${error.message}`)
    process.exitCode = 1
  })
}

module.exports = { startServer }
