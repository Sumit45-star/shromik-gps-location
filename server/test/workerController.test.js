const assert = require('node:assert/strict')
const { test } = require('node:test')
const Worker = require('../models/Worker')
const { listWorkers } = require('../controllers/workerController')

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

test('public worker search returns only public profile fields and filters through the database', async (t) => {
  let pipeline
  t.mock.method(Worker, 'aggregate', async (value) => {
    pipeline = value
    return [{
      workers: [{
        _id: 'worker-id',
        id: 'worker-id',
        name: 'Worker One',
        category: 'Electrician',
        profession: 'Electrical work',
        expectedWage: 700,
        workingAreas: ['Agrabad'],
        isAgentManaged: false,
      }],
      total: [{ count: 1 }],
    }]
  })

  const res = response()
  await listWorkers({
    query: {
      category: 'Electrician',
      location: 'Agrabad',
      availability: 'AVAILABLE',
      minWage: '500',
      maxWage: '900',
      page: '1',
      limit: '12',
    },
  }, res)

  assert.equal(res.statusCode, 200)
  assert.match(pipeline[0].$match.$and[0].$or[0].category.$regex, /Electrician/)
  const areaCondition = pipeline[0].$match.$and[1].$or
  assert.match(areaCondition[0].workingAreas.$elemMatch.$regex, /Agrabad/)
  assert.match(areaCondition[0].workingAreas.$elemMatch.$regex, /আগ্রাবাদ/)
  assert.equal(areaCondition[0].workingAreas.$elemMatch.$options, 'i')
  assert.deepEqual(areaCondition[1].canonicalArea, { $in: ['আগ্রাবাদ'] })
  assert.equal(pipeline[0].$match.availability, 'AVAILABLE')
  assert.equal(pipeline[0].$match.expectedWage.$gte, 500)
  assert.equal(pipeline[0].$match.expectedWage.$lte, 900)
  assert.equal(res.body.workers[0].id, 'worker-id')
  for (const privateField of ['phone', 'email', 'agent', 'latitude', 'longitude', 'locationPoint']) {
    assert.equal(Object.hasOwn(res.body.workers[0], privateField), false)
  }
})
