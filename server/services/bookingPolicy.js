const sameId = (left, right) => left !== null && left !== undefined &&
  right !== null && right !== undefined && String(left) === String(right)

const canTransitionBooking = ({ role, userId, booking, worker, agent, nextStatus }) => {
  if (
    role === 'CUSTOMER' &&
    nextStatus === 'CANCELLED' &&
    sameId(booking.customer, userId)
  ) {
    return ['PENDING', 'WORKER_CONTACTED', 'ACCEPTED'].includes(booking.status)
  }

  if (role === 'WORKER' && worker && sameId(booking.worker, worker._id)) {
    return (
      (['PENDING', 'WORKER_CONTACTED'].includes(booking.status) &&
        ['ACCEPTED', 'REJECTED'].includes(nextStatus)) ||
      (booking.status === 'ACCEPTED' && nextStatus === 'IN_PROGRESS') ||
      (booking.status === 'IN_PROGRESS' && nextStatus === 'COMPLETED')
    )
  }

  // An approved, active assigned agent manages the booking on the worker's
  // behalf - essential for workers without a phone who cannot respond in
  // the app themselves. The agent relays the request, then records the
  // worker's answer and the work progress.
  if (
    role === 'AGENT' &&
    agent &&
    agent.isApproved &&
    agent.isActive &&
    sameId(booking.agent, agent._id)
  ) {
    return (
      (booking.status === 'PENDING' &&
        ['WORKER_CONTACTED', 'ACCEPTED', 'REJECTED'].includes(nextStatus)) ||
      (booking.status === 'WORKER_CONTACTED' &&
        ['ACCEPTED', 'REJECTED'].includes(nextStatus)) ||
      (booking.status === 'ACCEPTED' && nextStatus === 'IN_PROGRESS') ||
      (booking.status === 'IN_PROGRESS' && nextStatus === 'COMPLETED')
    )
  }

  return false
}

module.exports = { canTransitionBooking }
