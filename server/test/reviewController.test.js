const assert = require('node:assert/strict')
const { test } = require('node:test')
const Booking = require('../models/Booking')
const Review = require('../models/Review')
const { createReview } = require('../controllers/reviewController')
const bookingId = '507f1f77bcf86cd799439011'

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

test('reviews require a completed booking owned by the customer', async (t) => {
  t.mock.method(Booking, 'findOne', async () => null)
  const create = t.mock.method(Review, 'create', async () => {
    throw new Error('Review must not be created')
  })
  const res = response()

  await createReview({
    user: { _id: 'customer-id' },
    body: { bookingId, rating: 5, comment: 'Good work' },
  }, res)

  assert.equal(res.statusCode, 403)
  assert.equal(create.mock.calls.length, 0)
})

test('a duplicate completed-booking review returns a conflict', async (t) => {
  t.mock.method(Booking, 'findOne', async () => ({
    _id: bookingId,
    worker: 'worker-id',
  }))
  const duplicateError = Object.assign(new Error('Duplicate key'), { code: 11000 })
  t.mock.method(Review, 'create', async () => { throw duplicateError })
  const res = response()

  await createReview({
    user: { _id: 'customer-id' },
    body: { bookingId, rating: 5 },
  }, res)

  assert.equal(res.statusCode, 409)
})
