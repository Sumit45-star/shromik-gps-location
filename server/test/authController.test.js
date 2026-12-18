const assert = require('node:assert/strict')
const { test } = require('node:test')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const { register, login, updateProfile } = require('../controllers/authController')

const response = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code
    return this
  },
  json(body) {
    this.body = body
    return this
  },
})

test('registration hashes the password and returns no credential material', async (t) => {
  let inserted
  t.mock.method(User, 'findOne', async () => null)
  t.mock.method(User, 'create', async (value) => {
    inserted = { ...value, _id: 'worker-id' }
    return inserted
  })

  const res = response()
  await register({
    body: {
      name: 'Worker One',
      phone: '01712345678',
      password: 'strong-password',
      role: 'WORKER',
    },
  }, res)

  assert.equal(res.statusCode, 201)
  assert.equal(inserted.role, 'WORKER')
  assert.notEqual(inserted.password, 'strong-password')
  assert.equal(await bcrypt.compare('strong-password', inserted.password), true)
  assert.equal(Object.hasOwn(res.body.user, 'password'), false)
})

test('login verifies the password and issues a signed access token', async (t) => {
  const password = 'strong-password'
  const hashedPassword = await bcrypt.hash(password, 4)
  const user = {
    _id: 'customer-id',
    name: 'Customer One',
    phone: '01712345678',
    email: '',
    role: 'CUSTOMER',
    isActive: true,
    password: hashedPassword,
  }
  const priorSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'test-only-secret-with-sufficient-length'
  t.after(() => {
    if (priorSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = priorSecret
  })
  t.mock.method(User, 'findOne', () => ({
    select: async () => user,
  }))

  const res = response()
  await login({ body: { phone: user.phone, password } }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.success, true)
  assert.equal(jwt.verify(res.body.token, process.env.JWT_SECRET).id, user._id)
  assert.equal(Object.hasOwn(res.body.user, 'password'), false)
})

test('profile updates cannot change account roles', async () => {
  const res = response()
  await updateProfile({ user: { _id: 'customer-id' }, body: { role: 'ADMIN' } }, res)
  assert.equal(res.statusCode, 400)
})
