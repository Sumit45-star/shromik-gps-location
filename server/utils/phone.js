// Bangladesh mobile numbers only: local 11-digit form 01XXXXXXXXX.
// +880 / 880 prefixes are accepted on input and normalized to the local
// form already stored for existing accounts; foreign numbers are rejected.
const BN_DIGITS = '০১২৩৪৫৬৭৮৯'
const toLatinDigits = (v) => String(v || '').replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
const normalizeBdPhone = (value) => {
  if (typeof value !== 'string') return null
  let digits = toLatinDigits(value).replace(/[\s\-()]/g, '')
  if (digits.startsWith('+880')) digits = '0' + digits.slice(4)
  else if (digits.startsWith('880') && digits.length === 13) digits = '0' + digits.slice(3)
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null
}
const isValidBdPhone = (value) => normalizeBdPhone(value) !== null
// Keep only what the +880-prefixed input should hold: the 11 local digits.
const localPhoneInput = (value) => {
  let digits = toLatinDigits(value).replace(/\D/g, '')
  if (digits.startsWith('880') && digits.length > 11) digits = '0' + digits.slice(3)
  return digits.slice(0, 11)
}
module.exports = { normalizeBdPhone, isValidBdPhone, localPhoneInput }
