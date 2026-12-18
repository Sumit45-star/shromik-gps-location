// Canonical Chattogram area list included with the project (Bangla + English
// names and common spelling/transliteration variants). Used to fuzzy-match
// typed addresses and area searches to one canonical area.
const AREAS = [
  { bn: 'আগ্রাবাদ', en: 'Agrabad', aliases: ['agrabad', 'agrabaad', 'আগ্রাবাদ'] },
  { bn: 'জিইসি মোড়', en: 'GEC Circle', aliases: ['gec', 'gec circle', 'gec mor', 'gec more', 'জিইসি', 'জিইসি মোড়', 'জিইসি মোড়'] },
  { bn: 'পাঁচলাইশ', en: 'Panchlaish', aliases: ['panchlaish', 'panchlaishh', 'panchlish', 'pachlaish', 'panchlaise', 'পাঁচলাইশ', 'পাচলাইশ', 'পাঁচলাইস'] },
  { bn: 'খুলশী', en: 'Khulshi', aliases: ['khulshi', 'khulsi', 'kulshi', 'খুলশী', 'খুলশি'] },
  { bn: 'হালিশহর', en: 'Halishahar', aliases: ['halishahar', 'halisahar', 'halishohor', 'হালিশহর'] },
  { bn: 'চকবাজার', en: 'Chawkbazar', aliases: ['chawkbazar', 'chowkbazar', 'chakbazar', 'chokbazar', 'চকবাজার'] },
  { bn: 'মুরাদপুর', en: 'Muradpur', aliases: ['muradpur', 'muradpoor', 'মুরাদপুর'] },
  { bn: 'বহদ্দারহাট', en: 'Bahaddarhat', aliases: ['bahaddarhat', 'bohoddarhat', 'bahaddar hat', 'বহদ্দারহাট'] },
  { bn: 'অক্সিজেন', en: 'Oxygen', aliases: ['oxygen', 'oxizen', 'অক্সিজেন'] },
  { bn: 'পতেঙ্গা', en: 'Patenga', aliases: ['patenga', 'potenga', 'পতেঙ্গা'] },
  { bn: 'বাকলিয়া', en: 'Bakalia', aliases: ['bakalia', 'bakoliya', 'বাকলিয়া', 'বাকলিয়া'] },
  { bn: 'দেওয়ানহাট', en: 'Dewanhat', aliases: ['dewanhat', 'dewanhut', 'দেওয়ানহাট', 'দেওয়ানহাট'] },
  { bn: 'নিউ মার্কেট', en: 'New Market', aliases: ['new market', 'newmarket', 'নিউ মার্কেট'] },
  { bn: 'পাহাড়তলী', en: 'Pahartali', aliases: ['pahartali', 'pahartoli', 'পাহাড়তলী', 'পাহাড়তলী'] },
  { bn: 'ইপিজেড', en: 'EPZ', aliases: ['epz', 'ইপিজেড'] },
]

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯'
const toEnglishDigits = (value) =>
  String(value).replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)))

// Lowercase, drop punctuation/spaces and common Bangla spelling variants so
// "Panchlaishh", "panch-laish" and "পাঁচলাইস" compare sensibly.
const normalize = (value) =>
  toEnglishDigits(value || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/ড়/g, 'ড়')
    .replace(/য়/g, 'য়')
    .replace(/[\s\-_.,'’/()]+/g, '')
    .trim()

const levenshtein = (a, b) => {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    previous = current
  }
  return previous[b.length]
}

const similarity = (a, b) => {
  if (!a || !b) return 0
  if (a === b) return 1
  if (a.includes(b) || b.includes(a)) return 0.92
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length)
}

// Score a typed string against every known name/alias of every area.
// The typed text may be a full address ("House 5, Road 2, Panchlaishh"),
// so each comma/space separated chunk is also scored.
const scoreAreas = (input) => {
  const raw = String(input || '').trim()
  if (!raw) return []
  const chunks = [raw, ...raw.split(/[,;|]/), ...raw.split(/\s+/)]
    .map(normalize)
    .filter((chunk) => chunk.length >= 2)
  const whole = normalize(raw)
  return AREAS.map((area) => {
    const names = [area.bn, area.en, ...area.aliases].map(normalize)
    let best = 0
    for (const name of names) {
      if (whole.includes(name)) best = Math.max(best, 0.95)
      for (const chunk of chunks) best = Math.max(best, similarity(chunk, name))
    }
    return { area, score: best }
  }).sort((a, b) => b.score - a.score)
}

// Best canonical area for typed text, or null when nothing is close enough.
const matchArea = (input, threshold = 0.72) => {
  const [top] = scoreAreas(input)
  return top && top.score >= threshold ? top.area : null
}

// Ranked suggestions for autocomplete (canonical Bangla names).
const suggestAreas = (input, limit = 5) =>
  scoreAreas(input)
    .filter((entry) => entry.score >= 0.45)
    .slice(0, limit)
    .map((entry) => entry.area)

// All spellings that should match an area in stored worker data.
const areaSpellings = (area) =>
  [...new Set([area.bn, area.en, ...area.aliases])].filter(Boolean)

// Exact canonical area for a value chosen from the system list (Bangla,
// English or a known alias spelling). Unlike matchArea this never guesses:
// anything outside the list returns null so saves can reject it.
const canonicalAreaName = (value) => {
  const target = normalize(value)
  if (!target) return null
  const found = AREAS.find((area) => [area.bn, area.en, ...area.aliases].some((name) => normalize(name) === target))
  return found ? found.bn : null
}

// Parse a money amount typed in search, e.g. "800", "৳৮০০", "1,000 taka".
// Returns null when the text is not (only) an amount.
const parseAmount = (input) => {
  const cleaned = toEnglishDigits(input || '')
    .replace(/৳|tk|taka|টাকা/gi, '')
    .replace(/,/g, '')
    .trim()
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null
  const amount = Number(cleaned)
  return Number.isFinite(amount) && amount >= 0 ? amount : null
}

module.exports = { AREAS, normalize, matchArea, suggestAreas, areaSpellings, parseAmount, canonicalAreaName }
