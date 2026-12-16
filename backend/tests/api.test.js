require('dotenv').config()
const { test, before, after, beforeEach, describe } = require('node:test')
const assert = require('node:assert')
const mongoose = require('mongoose')
const supertest = require('supertest')

const app = require('../app')
const User = require('../models/user')
const Category = require('../models/category')
const ShopItem = require('../models/shopItem')

const api = supertest(app)

let itemId
let itemId2

before(async () => {
  // Connect to a dedicated test database (dbName overrides whatever DB the URI
  // points at) so tests never touch the seeded application data.
  await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName: 'shopalot_test' })
})

after(async () => {
  await mongoose.disconnect()
})

beforeEach(async () => {
  await User.deleteMany({})
  await Category.deleteMany({})
  await ShopItem.deleteMany({})

  const category = await Category.create({ title: 'cooking', imageSrc: '', shopItems: [] })
  const items = await ShopItem.insertMany([
    { name: 'Carbonara', price: 20, imageUrl: ['a.jpg'], category: category._id, features: { title: 't', items: [] } },
    { name: 'Pizza', price: 15, imageUrl: ['b.jpg'], category: category._id, features: { title: 't', items: [] } },
  ])
  itemId = items[0]._id.toString()
  itemId2 = items[1]._id.toString()
  category.shopItems = items.map((i) => i._id)
  await category.save()
})

describe('users & auth', () => {
  test('POST /users creates a user', async () => {
    const res = await api.post('/users')
      .send({ username: 'alice', name: 'Alice', password: 'secret123' })
      .expect(201)
    assert.strictEqual(res.body.username, 'alice')
    assert.strictEqual(res.body.passwordHash, undefined) // never leaked
    const users = await User.find({})
    assert.strictEqual(users.length, 1)
  })

  test('POST /users rejects a username shorter than 4 chars', async () => {
    await api.post('/users').send({ username: 'bob', name: 'Bob', password: 'secret123' }).expect(400)
    const users = await User.find({})
    assert.strictEqual(users.length, 0)
  })

  test('POST /users rejects a missing or too-short password', async () => {
    await api.post('/users').send({ username: 'erin', name: 'Erin' }).expect(400)
    await api.post('/users').send({ username: 'erin', name: 'Erin', password: 'abcd' }).expect(400)
    const users = await User.find({})
    assert.strictEqual(users.length, 0)
  })

  test('GET /users is not exposed', async () => {
    await api.get('/users').expect(404)
  })

  test('POST /login with correct credentials returns a token', async () => {
    await api.post('/users').send({ username: 'bobby', name: 'Bobby', password: 'secret123' }).expect(201)
    const res = await api.post('/login').send({ username: 'bobby', password: 'secret123' }).expect(200)
    assert.ok(res.body.token)
    assert.strictEqual(res.body.username, 'bobby')
  })

  test('POST /login with wrong password is rejected (auth-bypass regression)', async () => {
    await api.post('/users').send({ username: 'carol', name: 'Carol', password: 'secret123' }).expect(201)
    await api.post('/login').send({ username: 'carol', password: 'WRONG' }).expect(401)
  })

  test('POST /login with unknown user is rejected', async () => {
    await api.post('/login').send({ username: 'nobody', password: 'secret123' }).expect(401)
  })
})

describe('demo accounts', () => {
  test('POST /auth/demo provisions a demo user and returns working credentials', async () => {
    const res = await api.post('/auth/demo').expect(201)
    assert.ok(res.body.token)
    assert.ok(res.body.username)
    assert.ok(res.body.password)
    assert.strictEqual(res.body.passwordHash, undefined) // never leaked

    const user = await User.findOne({ username: res.body.username })
    assert.strictEqual(user.isDemo, true)
    assert.ok(user.demoExpiresAt instanceof Date) // TTL field set

    // the returned credentials work for the paste-to-return sign-in
    const login = await api.post('/login')
      .send({ username: res.body.username, password: res.body.password })
      .expect(200)
    assert.ok(login.body.token)
  })

  test('POST /auth/demo creates a distinct account each time', async () => {
    const a = await api.post('/auth/demo').expect(201)
    const b = await api.post('/auth/demo').expect(201)
    assert.notStrictEqual(a.body.username, b.body.username)
    const users = await User.find({ isDemo: true })
    assert.strictEqual(users.length, 2)
  })
})

describe('catalog', () => {
  test('GET /shopItems returns the seeded items', async () => {
    const res = await api.get('/shopItems').expect(200)
    assert.strictEqual(res.body.length, 2)
  })

  test('GET /category returns categories with populated items', async () => {
    const res = await api.get('/category').expect(200)
    assert.strictEqual(res.body.length, 1)
    assert.strictEqual(res.body[0].shopItems.length, 2)
  })
})

describe('catalog is read-only', () => {
  test('POST /category is not exposed', async () => {
    await api.post('/category').send({ title: 'spam', imageSrc: '' }).expect(404)
    assert.strictEqual(await Category.countDocuments({}), 1)
  })

  test('POST /shopItems is not exposed', async () => {
    await api.post('/shopItems').send({ name: 'spam', price: 1 }).expect(404)
    assert.strictEqual(await ShopItem.countDocuments({}), 2)
  })
})

describe('cart (requires auth)', () => {
  let token

  beforeEach(async () => {
    await api.post('/users').send({ username: 'dave', name: 'Dave', password: 'secret123' })
    const res = await api.post('/login').send({ username: 'dave', password: 'secret123' })
    token = res.body.token
  })

  const auth = () => ({ Authorization: `Bearer ${token}` })

  test('rejects requests without a token', async () => {
    await api.post('/cart').send({ itemId }).expect(401)
  })

  test('POST /cart adds an item (quantity 1, populated)', async () => {
    const res = await api.post('/cart').set(auth()).send({ itemId }).expect(200)
    assert.strictEqual(res.body.length, 1)
    assert.strictEqual(res.body[0].quantity, 1)
    assert.strictEqual(res.body[0].item.name, 'Carbonara')
  })

  test('POST /cart twice increments quantity', async () => {
    await api.post('/cart').set(auth()).send({ itemId })
    const res = await api.post('/cart').set(auth()).send({ itemId, quantity: 2 }).expect(200)
    assert.strictEqual(res.body[0].quantity, 3)
  })

  test('PATCH /cart sets quantity; quantity 0 removes the line', async () => {
    await api.post('/cart').set(auth()).send({ itemId })
    let res = await api.patch('/cart').set(auth()).send({ itemId, quantity: 5 }).expect(200)
    assert.strictEqual(res.body[0].quantity, 5)
    res = await api.patch('/cart').set(auth()).send({ itemId, quantity: 0 }).expect(200)
    assert.strictEqual(res.body.length, 0)
  })

  test('DELETE /cart/:itemId removes one line; DELETE /cart clears the cart', async () => {
    await api.post('/cart').set(auth()).send({ itemId })
    await api.post('/cart').set(auth()).send({ itemId: itemId2 })
    let res = await api.delete(`/cart/${itemId}`).set(auth()).expect(200)
    assert.strictEqual(res.body.length, 1)
    assert.strictEqual(res.body[0].item.id, itemId2)
    res = await api.delete('/cart').set(auth()).expect(200)
    assert.strictEqual(res.body.length, 0)
  })
})
