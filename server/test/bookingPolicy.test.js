const assert = require('node:assert/strict')
const test = require('node:test')
const { canTransitionBooking } = require('../services/bookingPolicy')

const booking = (status, agent = 'agent-1') => ({
  customer: 'customer-1',
  worker: 'worker-1',
  agent,
  status,
})

const approvedAgent = { _id: 'agent-1', isApproved: true, isActive: true }

test('an assigned approved agent manages the booking for a phoneless worker', () => {
  const allowed = [
    ['PENDING', 'WORKER_CONTACTED'],
    ['PENDING', 'ACCEPTED'],
    ['PENDING', 'REJECTED'],
    ['WORKER_CONTACTED', 'ACCEPTED'],
    ['WORKER_CONTACTED', 'REJECTED'],
    ['ACCEPTED', 'IN_PROGRESS'],
    ['IN_PROGRESS', 'COMPLETED'],
  ]
  for (const [status, nextStatus] of allowed) {
    assert.equal(canTransitionBooking({
      role: 'AGENT',
      userId: 'agent-user',
      booking: booking(status),
      agent: approvedAgent,
      nextStatus,
    }), true, `${status} -> ${nextStatus}`)
  }

  const denied = [
    ['PENDING', 'IN_PROGRESS'],
    ['PENDING', 'COMPLETED'],
    ['PENDING', 'CANCELLED'],
    ['ACCEPTED', 'COMPLETED'],
    ['COMPLETED', 'ACCEPTED'],
    ['REJECTED', 'ACCEPTED'],
  ]
  for (const [status, nextStatus] of denied) {
    assert.equal(canTransitionBooking({
      role: 'AGENT',
      userId: 'agent-user',
      booking: booking(status),
      agent: approvedAgent,
      nextStatus,
    }), false, `${status} -> ${nextStatus}`)
  }
})

test('only the assigned approved active agent can act on the booking', () => {
  const pending = booking('PENDING')
  for (const agent of [
    { ...approvedAgent, isApproved: false },
    { ...approvedAgent, isActive: false },
    { ...approvedAgent, _id: 'other-agent' },
    null,
  ]) {
    assert.equal(canTransitionBooking({
      role: 'AGENT',
      userId: 'agent-user',
      booking: pending,
      agent,
      nextStatus: 'WORKER_CONTACTED',
    }), false)
  }
})

test('workers and customers keep their existing transitions', () => {
  const assignedWorker = { _id: 'worker-1' }
  assert.equal(canTransitionBooking({
    role: 'WORKER',
    userId: 'worker-user',
    booking: booking('PENDING'),
    worker: assignedWorker,
    nextStatus: 'ACCEPTED',
  }), true)
  assert.equal(canTransitionBooking({
    role: 'CUSTOMER',
    userId: 'other-customer',
    booking: booking('PENDING'),
    nextStatus: 'CANCELLED',
  }), false)
  assert.equal(canTransitionBooking({
    role: 'CUSTOMER',
    userId: 'customer-1',
    booking: booking('IN_PROGRESS'),
    nextStatus: 'CANCELLED',
  }), false)
})
