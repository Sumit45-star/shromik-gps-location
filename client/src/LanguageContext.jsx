import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { translations } from './translations'

const LANGUAGE_KEY = 'shromik.language'
const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    const saved = window.localStorage.getItem(LANGUAGE_KEY)
    return saved === 'en' ? 'en' : 'bn'
  })

  useEffect(() => {
    document.documentElement.lang = language
    document.title = translations[language].documentTitle
  }, [language])

  const value = useMemo(() => ({
    language,
    setLanguage(nextLanguage) {
      if (nextLanguage !== 'bn' && nextLanguage !== 'en') return
      window.localStorage.setItem(LANGUAGE_KEY, nextLanguage)
      setLanguageState(nextLanguage)
    },
    t(key) {
      return translations[language][key] || key
    },
  }), [language])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used within LanguageProvider')
  return context
}
