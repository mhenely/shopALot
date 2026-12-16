const userRouter = require('express').Router()
const bcrypt = require('bcrypt')

const User = require('../models/user')

const SALT_ROUNDS = 10
const MIN_PASSWORD_LENGTH = 5

userRouter.post('/', async (request, response, next) => {
  const { username, name, password } = request.body

  // Checked here because the schema only ever sees the hash, not the password.
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return response.status(400).json({
      error: `password must be at least ${MIN_PASSWORD_LENGTH} characters`
    })
  }

  try {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)
    const savedUser = await new User({ username, name, passwordHash }).save()
    response.status(201).json(savedUser)
  }
  catch (error) {
    next(error)
  }
})

module.exports = userRouter
