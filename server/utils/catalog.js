// Canonical option lists (mirrored client/server). Stored values are the
// English names; display labels follow the selected language.
const DATA = {"prof": [["ইলেকট্রিশিয়ান", "Electrician"], ["প্লাম্বার", "Plumber"], ["রাঁধুনি / বুয়া", "Cook / Maid"], ["রাজমিস্ত্রি", "Mason"], ["রংমিস্ত্রি", "Painter"], ["মালী", "Gardener"], ["কাঠমিস্ত্রি", "Carpenter"], ["এসি টেকনিশিয়ান", "AC Technician"], ["ফ্রিজ মেকানিক", "Refrigerator Repair"], ["গাড়ি চালক", "Driver"], ["ওয়েল্ডার", "Welder"], ["টাইলস মিস্ত্রি", "Tiles Fitter"], ["পরিচ্ছন্নতাকর্মী", "Cleaner"], ["গাড়ি মেকানিক", "Mechanic"], ["নিরাপত্তাকর্মী", "Security Guard"], ["শ্রমিক / হেলপার", "General Laborer"], ["টেইলার", "Tailor"], ["মুভিং সার্ভিস", "Moving Service"]], "skills": [["ওয়্যারিং", "Wiring"], ["ফ্যান মেরামত", "Fan repair"], ["পাইপ লাগানো", "Pipe fitting"], ["লিক মেরামত", "Leak repair"], ["বাসা পরিষ্কার", "Home cleaning"], ["রান্নাঘর পরিষ্কার", "Kitchen cleaning"], ["রান্না", "Cooking"], ["ইটের কাজ", "Brickwork"], ["প্লাস্টার", "Plastering"], ["দেয়ালে রং", "Wall painting"], ["কাঠের কাজ", "Woodwork"], ["বাগান পরিচর্যা", "Gardening"], ["এসি সার্ভিসিং", "AC servicing"], ["ফ্রিজ মেরামত", "Fridge repair"], ["গাড়ি চালানো", "Driving"], ["ওয়েল্ডিং", "Welding"], ["টাইলস লাগানো", "Tiles fitting"], ["গাড়ি মেরামত", "Car repair"], ["পাহারা", "Guarding"], ["ভারী জিনিস বহন", "Heavy lifting"], ["পোশাক সেলাই", "Custom sewing"], ["পোশাক মেরামত", "Clothing repair"], ["আসবাব বহন", "Furniture moving"], ["সাধারণ কাজ", "General work"]], "aliases": {"electrical": "Electrician", "plumbing": "Plumber", "cleaning": "Cleaner", "home cleaner": "Cleaner", "masonry": "Mason", "painting": "Painter", "carpentry": "Carpenter", "driving": "Driver", "security": "Security Guard", "moving": "Moving Service", "tailoring": "Tailor", "general": "General Laborer", "worker": "General Laborer", "কর্মী": "General Laborer", "সাধারণ শ্রমিক": "General Laborer", "পরিচ্ছন্নতা": "Cleaner"}}
const PROFESSIONS = DATA.prof.map(([bn, en]) => ({ bn, en }))
const SKILLS = DATA.skills.map(([bn, en]) => ({ bn, en }))
const PROFESSION_ALIASES = DATA.aliases
const norm = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ')
const findIn = (list, value) => list.find((i) => norm(i.bn) === norm(value) || norm(i.en) === norm(value)) || null
const normalizeProfession = (value) => {
  const found = findIn(PROFESSIONS, value)
  if (found) return found.en
  return PROFESSION_ALIASES[norm(value)] || null
}
const normalizeSkill = (value) => {
  const found = findIn(SKILLS, value)
  return found ? found.en : null
}
const normalizeList = (values, normalizeOne) => {
  if (!Array.isArray(values)) return null
  const out = []
  for (const value of values) {
    const normalized = normalizeOne(value)
    if (!normalized) return null
    if (!out.includes(normalized)) out.push(normalized)
  }
  return out
}
module.exports = { PROFESSIONS, SKILLS, normalizeProfession, normalizeSkill, normalizeList }
