const assert = require('node:assert/strict')
const { test } = require('node:test')
const { matchArea, suggestAreas, parseAmount } = require('../utils/areas')

test('area matching handles Bangla, English and misspellings', () => {
  assert.equal(matchArea('পাঁচলাইশ').en, 'Panchlaish')
  assert.equal(matchArea('Panchlaish').bn, 'পাঁচলাইশ')
  assert.equal(matchArea('Panchlaishh').en, 'Panchlaish')
  assert.equal(matchArea('পাঁচলাইস').en, 'Panchlaish')
  assert.equal(matchArea('khulsi').bn, 'খুলশী')
  assert.equal(matchArea('House 5, Road 2, Agrabad').bn, 'আগ্রাবাদ')
  assert.equal(matchArea('বাসা ৫, খুলশী').en, 'Khulshi')
  assert.equal(matchArea('zzzzqq'), null)
  assert.equal(matchArea(''), null)
})

test('area suggestions are ranked for autocomplete', () => {
  assert.equal(suggestAreas('agra')[0].en, 'Agrabad')
  assert.equal(suggestAreas('পাঁচ')[0].en, 'Panchlaish')
})

test('money amounts parse from search text', () => {
  assert.equal(parseAmount('800'), 800)
  assert.equal(parseAmount('৳৮০০'), 800)
  assert.equal(parseAmount('1,000 taka'), 1000)
  assert.equal(parseAmount('electrician'), null)
  assert.equal(parseAmount(''), null)
})
