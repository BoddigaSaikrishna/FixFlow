require('dotenv').config()

const bcrypt = require('bcryptjs')
const mongoose = require('mongoose')
const User = require('../models/User')
const AppError = require('../lib/AppError')
const { validateUserInput } = require('../lib/userValidation')

async function seedAdmin() {
  const mongoUri = process.env.MONGODB_URI

  if (!mongoUri || mongoUri.includes('<username>')) {
    throw new Error('Set MONGODB_URI in server/.env before bootstrapping an Admin.')
  }

  const { name, email, password } = validateUserInput({
    name: process.env.BOOTSTRAP_ADMIN_NAME,
    email: process.env.BOOTSTRAP_ADMIN_EMAIL,
    password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
  })

  await mongoose.connect(mongoUri)

  try {
    const existingAdmin = await User.exists({ role: 'Admin' })

    if (existingAdmin) {
      throw new AppError(409, 'ADMIN_ALREADY_EXISTS', 'An Admin account already exists.')
    }

    const existingUser = await User.exists({ email })

    if (existingUser) {
      throw new AppError(409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists.')
    }

    const passwordHash = await bcrypt.hash(password, 12)
    await User.create({
      name,
      email,
      password: passwordHash,
      role: 'Admin',
    })

    console.log(`Created the initial Admin account for ${email}.`)
  } finally {
    await mongoose.disconnect()
  }
}

seedAdmin().catch((error) => {
  console.error(`Unable to bootstrap Admin: ${error.message}`)
  process.exitCode = 1
})
