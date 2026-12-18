const assert = require('node:assert/strict')
const { test } = require('node:test')
const { normalizeBdPhone, localPhoneInput } = require('../utils/phone')
const { normalizeWorkerOptions } = require('../utils/workerFields')
const { canonicalAreaName } = require('../utils/areas')

test('Bangladesh phone validation accepts only 11-digit 01 numbers', () => {
  assert.equal(normalizeBdPhone('01756439841'), '01756439841')
  assert.equal(normalizeBdPhone('+8801756439841'), '01756439841')
  assert.equal(normalizeBdPhone('8801756439841'), '01756439841')
  assert.equal(normalizeBdPhone('০১৭৫৬৪৩৯৮৪১'), '01756439841')
  assert.equal(normalizeBdPhone('0175643984'), null) // too short
  assert.equal(normalizeBdPhone('017564398411'), null) // too long
  assert.equal(normalizeBdPhone('02756439841'), null) // not a mobile prefix
  assert.equal(normalizeBdPhone('01256439841'), null) // invalid operator digit
  assert.equal(normalizeBdPhone('+919876543210'), null) // foreign number
  assert.equal(normalizeBdPhone('+14155552671'), null) // foreign number
  assert.equal(normalizeBdPhone('abcdefghijk'), null)
  assert.equal(localPhoneInput('+8801756439841'), '01756439841')
  assert.equal(localPhoneInput('0175643984111'), '01756439841')
})

test('canonical area names accept list values only', () => {
  assert.equal(canonicalAreaName('পাঁচলাইশ'), 'পাঁচলাইশ')
  assert.equal(canonicalAreaName('Panchlaish'), 'পাঁচলাইশ')
  assert.equal(canonicalAreaName('Pachlaish'), 'পাঁচলাইশ') // known alias spelling
  assert.equal(canonicalAreaName('Panchlaiss'), null) // misspelling outside the list
  assert.equal(canonicalAreaName('Dhaka'), null)
  assert.equal(canonicalAreaName(''), null)
})

test('worker options normalize known values and reject free text', () => {
  const updates = {
    category: 'প্লাম্বার',
    professions: ['Plumber', 'ইলেকট্রিশিয়ান', 'Plumber'],
    skills: ['Pipe fitting', 'লিক মেরামত'],
    workingAreas: ['Panchlaish', 'আগ্রাবাদ'],
  }
  assert.equal(normalizeWorkerOptions(updates), null)
  assert.equal(updates.category, 'Plumber')
  assert.deepEqual(updates.professions, ['Plumber', 'Electrician'])
  assert.equal(updates.profession, 'Plumber')
  assert.deepEqual(updates.skills, ['Pipe fitting', 'Leak repair'])
  assert.deepEqual(updates.workingAreas, ['পাঁচলাইশ', 'আগ্রাবাদ'])
  assert.equal(updates.canonicalArea, 'পাঁচলাইশ')

  // Legacy aliases still map onto the canonical list.
  const legacy = { category: 'Plumbing', profession: 'Home Cleaner' }
  assert.equal(normalizeWorkerOptions(legacy), null)
  assert.equal(legacy.category, 'Plumber')
  assert.deepEqual(legacy.professions, ['Cleaner'])

  assert.match(normalizeWorkerOptions({ category: 'Rocket scientist' }), /Work type/)
  assert.match(normalizeWorkerOptions({ professions: ['Plumber', 'Wizard'] }), /Professions/)
  assert.match(normalizeWorkerOptions({ professions: [] }), /Professions/)
  assert.match(normalizeWorkerOptions({ skills: ['Magic'] }), /Skills/)
  assert.match(normalizeWorkerOptions({ workingAreas: ['Panchlaiss'] }), /Working areas/)
  assert.match(normalizeWorkerOptions({ workingAreas: ['Dhaka'] }), /Working areas/)
})
