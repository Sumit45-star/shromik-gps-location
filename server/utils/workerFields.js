const { normalizeProfession, normalizeSkill, normalizeList } = require('./catalog')
const { canonicalAreaName } = require('./areas')

// Option-based worker fields: work type (category), professions/services
// (multiple), skills (multiple) and working areas (multiple) may only hold
// values from the canonical system lists. Legacy spellings/aliases of known
// values are normalized; anything outside the lists is rejected so a
// profile can never become unfindable through a free-typed value.
// Mutates `updates`; returns an error message string or null.
const normalizeWorkerOptions = (updates) => {
  if (updates.category !== undefined) {
    const category = normalizeProfession(updates.category)
    if (!category) return 'Work type must be chosen from the list'
    updates.category = category
  }

  const professionInput = updates.professions !== undefined
    ? updates.professions
    : updates.profession !== undefined
      ? [updates.profession]
      : undefined
  if (professionInput !== undefined) {
    if (!Array.isArray(professionInput) || professionInput.length > 18) {
      return 'Professions must be chosen from the list'
    }
    const professions = normalizeList(professionInput, normalizeProfession)
    if (!professions || !professions.length) return 'Professions must be chosen from the list'
    updates.professions = professions
    updates.profession = professions[0]
  }

  if (updates.skills !== undefined) {
    if (!Array.isArray(updates.skills) || updates.skills.length > 30) {
      return 'Skills must be chosen from the list'
    }
    const skills = normalizeList(updates.skills, normalizeSkill)
    if (!skills) return 'Skills must be chosen from the list'
    updates.skills = skills
  }

  if (updates.workingAreas !== undefined) {
    if (!Array.isArray(updates.workingAreas) || updates.workingAreas.length > 15) {
      return 'Working areas must be chosen from the list'
    }
    const areas = normalizeList(updates.workingAreas, canonicalAreaName)
    if (!areas) return 'Working areas must be chosen from the list'
    updates.workingAreas = areas
    updates.canonicalArea = areas[0] || ''
  }

  return null
}

module.exports = { normalizeWorkerOptions }
