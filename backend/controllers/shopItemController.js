const shopItemRouter = require('express').Router()
const ShopItem = require('../models/shopItem')

// Read-only over HTTP: the catalog is managed by scripts/seed.js.
shopItemRouter.get('/', async (request, response, next) => {
  try {
    const shopItems = await ShopItem.find({}).populate('category', {
      title: 1
    })
    return response.status(200).json(shopItems)
  }
  catch (error) {
    next(error)
  }
})

module.exports = shopItemRouter
