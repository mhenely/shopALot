const categoryRouter = require('express').Router()
const Category = require('../models/category')

// Read-only over HTTP: the catalog is managed by scripts/seed.js.
categoryRouter.get('/', async (request, response, next) => {
  try {
    const categories = await Category.find({}).populate('shopItems')
    response.status(200).json(categories)
  }
  catch (error) {
    next(error)
  }
})

module.exports = categoryRouter
