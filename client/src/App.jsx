
import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import Dashboard from './Dashboard'
import FAQ from './components/FAQ'
import Footer from './components/Footer'
import InfoPage from './pages/InfoPage'
import { useAuth } from './AuthContext'
import { useLanguage } from './LanguageContext'
import { areaName, categories, categoryName, formatNumber, professionName, skillName, translateError } from './translations'
import { AREAS } from './areas'
import { isValidBdPhone } from './phone'
import { PhoneField } from './OptionFields'

// Optional Cloudflare Turnstile captcha: only shown when the site key is
// configured at build time; without it the auth form is unchanged.
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY

const demoWorkers = [
  { id: 'demo-worker-1', name: 'Rahim Uddin', profession: 'Electrician', category: 'Electrical', workingAreas: ['Panchlaish'], experienceYears: 5, skills: ['Wiring', 'Fan repair'], expectedWage: 800, profileImage: '/images/demo-worker-male.webp', isDemo: true },
  { id: 'demo-worker-2', name: 'Nusrat Akter', profession: 'Home Cleaner', category: 'Cleaning', workingAreas: ['Khulshi'], experienceYears: 3, skills: ['Home cleaning', 'Kitchen cleaning'], expectedWage: 600, profileImage: '/images/demo-worker-female.webp', isDemo: true },
  { id: 'demo-worker-3', name: 'Karim Hossain', profession: 'Plumber', category: 'Plumbing', workingAreas: ['Agrabad'], experienceYears: 7, skills: ['Pipe fitting', 'Leak repair'], expectedWage: 900, profileImage: '/images/demo-worker-male.webp', isDemo: true },
  { id: 'demo-worker-4', name: 'Mitu Das', profession: 'Tailor', category: 'Tailoring', workingAreas: ['GEC'], experienceYears: 4, skills: ['Clothing repair', 'Custom sewing'], expectedWage: 700, profileImage: '/images/demo-worker-female.webp', isDemo: true },
]

function App() {
  const [search, setSearch] = useState('')
  const [selectedAreas, setSelectedAreas] = useState([])
  const [locationCoordinates, setLocationCoordinates] = useState(null)
  const [locationBusy, setLocationBusy] = useState(false)
  const [locationMessage, setLocationMessage] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('সব')
  const [workerType, setWorkerType] = useState('সব')
  const [minWage, setMinWage] = useState('')
  const [maxWage, setMaxWage] = useState('')
  const [availability, setAvailability] = useState('')
  const [sort, setSort] = useState('newest')
  const [categoryOptions, setCategoryOptions] = useState(categories)
  const [catalogError, setCatalogError] = useState('')
  const [workerList, setWorkerList] = useState([])
  const [featuredWorkers, setFeaturedWorkers] = useState([])
  const [featuredReviews, setFeaturedReviews] = useState([])
  const [dashboardOpen, setDashboardOpen] = useState(false)
  const [activeInfoPage, setActiveInfoPage] = useState('')
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 })
  const [page, setPage] = useState(1)
  const [reloadWorkers, setReloadWorkers] = useState(0)
  const [loadingWorkers, setLoadingWorkers] = useState(true)
  const [workerError, setWorkerError] = useState('')
  const [authMode, setAuthMode] = useState('')
  const [authForm, setAuthForm] = useState({ name: '', phone: '', email: '', password: '', role: 'CUSTOMER', area: '', organizationName: '', address: '' })
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [captchaToken, setCaptchaToken] = useState('')
  const captchaRef = useRef(null)
  const captchaWidgetId = useRef(null)
  const [selectedWorker, setSelectedWorker] = useState(null)
  const [pendingBookingWorker, setPendingBookingWorker] = useState(null)
  const [reviewTarget, setReviewTarget] = useState(null)
  const [workerReviews, setWorkerReviews] = useState([])
  const [reviewsBusy, setReviewsBusy] = useState(false)
  const [reviewsError, setReviewsError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [bookingHistory, setBookingHistory] = useState([])
  const [historyBusy, setHistoryBusy] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [hiringMethod, setHiringMethod] = useState('DIRECT')
  const [requestedDate, setRequestedDate] = useState('')
  const [bookingMessage, setBookingMessage] = useState('')
  const [bookingBusy, setBookingBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, loading: authLoading, error: sessionError, login, register, logout } = useAuth()
  const { language, setLanguage, t } = useLanguage()

  useEffect(() => {
    if (sessionError) setNotice(sessionError)
  }, [sessionError])

  useEffect(() => {
    let active = true
    Promise.all([api.catalog.categories(), api.catalog.locations()])
      .then(([categoryResult, locationResult]) => {
        if (!active) return
        if (categoryResult.categories.length) {
          setCategoryOptions(categoryResult.categories.map((item) => {
            const presentation = categories.find((category) => category.name === item.name || category.en === item.name || category.en === item.nameEn)
            return {
              name: item.name,
              en: item.nameEn || item.name,
              icon: presentation?.icon || '✦',
              color: presentation?.color || 'bg-emerald-50 text-emerald-700',
            }
          }))
        }
      })
      .catch((error) => {
        if (active) setCatalogError(error.message)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    setPage(1)
  }, [search, selectedAreas, selectedCategory, workerType, minWage, maxWage, availability, sort])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      setLoadingWorkers(true)
      setWorkerError('')
      const params = {
        search: search.trim(),
        location: selectedAreas.join(','),
        latitude: locationCoordinates?.latitude,
        longitude: locationCoordinates?.longitude,
        category: selectedCategory === 'সব' ? '' : selectedCategory,
        agentManaged: workerType === 'Direct' ? 'false' : workerType === 'Managed' ? 'true' : '',
        minWage,
        maxWage,
        availability,
        sort,
        page,
        limit: 12,
      }
      api.workers.list(params).then(async (result) => {
        // Older worker profiles may only have a text area, not GPS coordinates.
        if (locationCoordinates && selectedAreas.length && !result.workers.length) {
          return api.workers.list({ ...params, latitude: undefined, longitude: undefined })
        }
        return result
      }).then((result) => {
        if (!active) return
        setWorkerList((previous) => page === 1 ? result.workers : [...previous, ...result.workers])
        setPagination(result.pagination)
      }).catch((error) => {
        if (!active) return
        if (page === 1) {
          setWorkerList([])
          setPagination({ page: 1, pages: 0, total: 0 })
        }
        setWorkerError(error.message)
      }).finally(() => {
        if (active) setLoadingWorkers(false)
      })
    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [search, selectedAreas, locationCoordinates, selectedCategory, workerType, minWage, maxWage, availability, sort, page, reloadWorkers])

  useEffect(() => {
    let active = true
    api.workers.list({ sort: 'newest', page: 1, limit: 4 })
      .then((result) => {
        if (!active) return
        const liveWorkers = (result.workers || []).slice(0, 4)
        setFeaturedWorkers(liveWorkers.length ? liveWorkers : demoWorkers)
        const rated = liveWorkers.filter((worker) => Number(worker.reviewCount) > 0)
        return Promise.all(rated.map((worker) =>
          api.workers.reviews(worker.id || worker._id).catch(() => ({ reviews: [] }))
        ))
      })
      .then((results) => {
        if (!active || !results) return
        const reviews = results.flatMap((result) => result.reviews || [])
          .filter((review) => review.comment && String(review.comment).trim())
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
        setFeaturedReviews(reviews.slice(0, 3))
      })
      .catch(() => { if (active) { setFeaturedWorkers(demoWorkers); setFeaturedReviews([]) } })
    return () => { active = false }
  }, [reloadWorkers])

  const resetCaptcha = () => {
    setCaptchaToken('')
    if (window.turnstile && captchaWidgetId.current !== null) {
      try { window.turnstile.reset(captchaWidgetId.current) } catch { /* widget already gone */ }
    }
  }

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !authMode) return undefined
    let cancelled = false
    const renderWidget = () => {
      if (cancelled || !captchaRef.current || !window.turnstile) return
      captchaRef.current.innerHTML = ''
      captchaWidgetId.current = window.turnstile.render(captchaRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (token) => setCaptchaToken(token),
        'expired-callback': () => setCaptchaToken(''),
        'error-callback': () => setCaptchaToken(''),
      })
    }
    if (window.turnstile) {
      renderWidget()
    } else {
      const script = document.createElement('script')
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.onload = renderWidget
      document.head.appendChild(script)
    }
    return () => {
      cancelled = true
      setCaptchaToken('')
      if (window.turnstile && captchaWidgetId.current !== null) {
        try { window.turnstile.remove(captchaWidgetId.current) } catch { /* widget already gone */ }
        captchaWidgetId.current = null
      }
    }
  }, [authMode])

  const searchByTypedLocation = async () => {
    setLocationCoordinates(null)
    setLocationMessage(selectedAreas.length
      ? { bn: `“${selectedAreas.map((area) => areaName(area, 'bn')).join(', ')}” এলাকার কর্মী দেখানো হচ্ছে।`, en: `Showing workers for “${selectedAreas.map((area) => areaName(area, 'en')).join(', ')}”.` }
      : '')
    setPage(1)
  }

  const toggleSelectedArea = (area) => {
    setLocationCoordinates(null)
    setLocationMessage('')
    setSelectedAreas((previous) => previous.includes(area)
      ? previous.filter((item) => item !== area)
      : [...previous, area])
  }

  const searchByCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage({ bn: 'এই ব্রাউজারে অবস্থান শনাক্ত করা যায় না। তালিকা থেকে এলাকা বেছে খুঁজুন।', en: 'This browser does not support location detection. Choose an area from the list instead.' })
      return
    }
    setLocationBusy(true)
    setLocationMessage({ bn: 'অবস্থানের অনুমতির জন্য অপেক্ষা করা হচ্ছে…', en: 'Waiting for location permission…' })
    navigator.geolocation.getCurrentPosition(async (position) => {
      const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude }
      setLocationCoordinates(coords)
      setSelectedArea('')
      setLocationMessage({ bn: 'আপনার অবস্থান থেকে কাছের কর্মী আগে দেখানো হচ্ছে।', en: 'Showing the nearest workers to your current location first.' })
      setPage(1)
      setLocationBusy(false)
    }, (error) => {
      const message = error.code === 1
        ? { bn: 'অবস্থানের অনুমতি দেওয়া হয়নি। তালিকা থেকে এলাকা বেছে খুঁজুন।', en: 'Location permission was denied. Choose an area from the list to search.' }
        : error.code === 2
          ? { bn: 'আপনার অবস্থান পাওয়া যাচ্ছে না। তালিকা থেকে এলাকা বেছে খুঁজুন।', en: 'Your location is unavailable. Choose an area from the list.' }
          : { bn: 'অবস্থান পেতে দেরি হচ্ছে। আবার চেষ্টা করুন অথবা তালিকা থেকে এলাকা বেছে খুঁজুন।', en: 'Location request timed out. Try again or search manually.' }
      setLocationMessage(message)
      setLocationBusy(false)
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
  }

  const resetFilters = () => {
    setSearch('')
    setSelectedArea('')
    setLocationCoordinates(null)
    setLocationMessage('')
    setSelectedCategory('সব')
    setWorkerType('সব')
    setMinWage('')
    setMaxWage('')
    setAvailability('')
    setSort('newest')
  }

  const openBooking = (worker) => {
    if (!user) {
      setPendingBookingWorker(worker)
      setAuthError(t('authRequired'))
      setAuthMode('login')
      return
    }
    if (user.role !== 'CUSTOMER') {
      setNotice(t('authRequired'))
      return
    }
    setSelectedWorker(worker)
    setHiringMethod(worker.isAgentManaged ? 'AGENT_ASSISTED' : 'DIRECT')
  }

  const openReviews = async (worker) => {
    setReviewTarget(worker)
    setWorkerReviews([])
    setReviewsError('')
    setReviewsBusy(true)
    try {
      const result = await api.workers.reviews(worker.id || worker._id)
      setWorkerReviews(result.reviews)
    } catch (error) {
      setReviewsError(error.message)
    } finally {
      setReviewsBusy(false)
    }
  }

  const loadBookingHistory = async () => {
    setHistoryBusy(true)
    setHistoryError('')
    try {
      const result = await api.bookings.mine()
      setBookingHistory(result.bookings)
    } catch (error) {
      setHistoryError(error.message)
    } finally {
      setHistoryBusy(false)
    }
  }

  const openBookingHistory = () => {
    setHistoryOpen(true)
    loadBookingHistory()
  }

  const updateBooking = async (booking, status) => {
    setHistoryBusy(true)
    setHistoryError('')
    try {
      await api.bookings.updateStatus(booking._id, status)
      await loadBookingHistory()
    } catch (error) {
      setHistoryError(error.message)
      setHistoryBusy(false)
    }
  }

  const submitAuth = async (event) => {
    event.preventDefault()
    if (!isValidBdPhone(authForm.phone)) { setAuthError(t('invalidPhone')); return }
    setAuthBusy(true)
    setAuthError('')
    try {
      if (authMode === 'register') {
        await register({
          ...(TURNSTILE_SITE_KEY ? { turnstileToken: captchaToken } : {}),
          name: authForm.name,
          phone: authForm.phone,
          email: authForm.email || undefined,
          password: authForm.password,
          role: authForm.role,
          ...(authForm.role === 'AGENT'
            ? {
                area: authForm.area,
                organizationName: authForm.organizationName || undefined,
                address: authForm.address || undefined,
              }
            : {}),
        })
      }
      if (authMode === 'register' && TURNSTILE_SITE_KEY) {
        // Turnstile tokens are single-use, so registration cannot reuse the
        // same token for an automatic login; ask the user to log in fresh.
        setAuthMode('login')
        setNotice(t('registeredNowLogin'))
        return
      }
      const result = await login({
        phone: authForm.phone,
        password: authForm.password,
        ...(TURNSTILE_SITE_KEY ? { turnstileToken: captchaToken } : {}),
      })
      setAuthMode('')
      setAuthError('')
      if (pendingBookingWorker) {
        if (result.user.role === 'CUSTOMER') {
          setSelectedWorker(pendingBookingWorker)
          setHiringMethod(pendingBookingWorker.isAgentManaged ? 'AGENT_ASSISTED' : 'DIRECT')
        } else {
          setNotice(t('authRequired'))
        }
        setPendingBookingWorker(null)
      }
    } catch (error) {
      setAuthError(error.message)
      if (TURNSTILE_SITE_KEY) resetCaptcha()
    } finally {
      setAuthBusy(false)
    }
  }

  const submitBooking = async (event) => {
    event.preventDefault()
    if (!selectedWorker) return
    setBookingBusy(true)
    setNotice('')
    try {
      await api.bookings.create({
        workerId: selectedWorker.id || selectedWorker._id,
        hiringMethod,
        requestedDate: requestedDate || undefined,
        message: bookingMessage,
      })
      setSelectedWorker(null)
      setRequestedDate('')
      setBookingMessage('')
      setNotice(t('bookingSuccess'))
    } catch (error) {
      setNotice(error.message)
    } finally {
      setBookingBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f9f8] text-slate-800">

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-5 sm:py-3.5 lg:px-8">

          <a href="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#07865e] text-2xl font-bold text-white shadow-lg sm:h-12 sm:w-12">
              {t('logoLetter')}
            </div>
            <div className="hidden min-[360px]:block">
              <h1 className="whitespace-nowrap text-lg font-extrabold text-slate-900 sm:text-xl">
                {t('brandName')}<span className="text-[#07865e]">.</span>
              </h1>
              <p className="hidden whitespace-nowrap text-[10px] font-bold tracking-[2px] text-slate-400 sm:block">
                {t('brandTagline')}
              </p>
            </div>
          </a>

          <nav className="hidden items-center gap-8 text-sm font-semibold text-slate-600 lg:flex">
            <a href="#" className="text-[#07865e]">{t('home')}</a>
            <a href="#services" className="hover:text-[#07865e]">{t('services')}</a>
            <a href="#workers" className="hover:text-[#07865e]">{t('findWorkers')}</a>
            <a href="#about" className="hover:text-[#07865e]">{t('about')}</a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <label className="sr-only" htmlFor="language-select">{t('language')}</label>
            <select
              id="language-select"
              aria-label={t('language')}
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              className="max-w-[80px] rounded-xl min-[420px]:max-w-[92px] border border-slate-200 bg-white px-1.5 py-2 text-xs font-bold text-slate-700 sm:max-w-none sm:px-2"
            >
              <option value="bn">বাংলা</option>
              <option value="en">English</option>
            </select>
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setDashboardOpen(true)}
                  title={t('openDashboard')}
                  className="max-w-20 truncate rounded-xl px-2 py-2.5 text-sm font-bold text-[#07865e] hover:bg-emerald-50 min-[420px]:max-w-28 sm:max-w-32 sm:px-3"
                >
                  {user.name}
                </button>
                {['CUSTOMER', 'WORKER', 'AGENT'].includes(user.role) && (
                  <button
                    onClick={openBookingHistory}
                    className="hidden rounded-xl px-3 py-2.5 text-sm font-bold text-[#07865e] hover:bg-emerald-50 sm:block"
                  >
                    {t('myBookings')}
                  </button>
                )}
                <button
                  onClick={() => logout().catch((error) => setNotice(error.message))}
                  className="hidden rounded-xl px-3 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100 sm:block"
                >
                  {t('logout')}
                </button>
              </>
            ) : authLoading ? (
              <span role="status" className="px-3 py-2 text-xs font-semibold text-slate-400">{t('loggingIn')}</span>
            ) : (
              <>
                <button
                  onClick={() => { setAuthError(''); setAuthMode('login') }}
                  className="hidden rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-100 sm:block"
                >
                  {t('login')}
                </button>
                <button
                  onClick={() => { setAuthError(''); setAuthMode('register') }}
                  className="rounded-xl bg-[#07865e] px-3 py-2.5 text-sm font-bold text-white hover:bg-[#066c4d] sm:px-4"
                >
                  {t('register')}
                </button>
              </>
            )}
            <button
              type="button"
              aria-label={menuOpen ? t('closeMenu') : t('menu')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-xl font-bold text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              {menuOpen ? '×' : '☰'}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden">
            <div className="flex flex-col text-sm font-semibold text-slate-700">
              <a href="#" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-3 text-[#07865e] hover:bg-emerald-50">{t('home')}</a>
              <a href="#services" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-3 hover:bg-emerald-50">{t('services')}</a>
              <a href="#workers" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-3 hover:bg-emerald-50">{t('findWorkers')}</a>
              <a href="#about" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-3 hover:bg-emerald-50">{t('about')}</a>
              {!user && !authLoading && (
                <button type="button" onClick={() => { setMenuOpen(false); setAuthError(''); setAuthMode('login') }} className="rounded-lg px-3 py-3 text-left hover:bg-emerald-50 sm:hidden">{t('login')}</button>
              )}
              {user && ['CUSTOMER', 'WORKER', 'AGENT'].includes(user.role) && (
                <button type="button" onClick={() => { setMenuOpen(false); openBookingHistory() }} className="rounded-lg px-3 py-3 text-left hover:bg-emerald-50 sm:hidden">{t('myBookings')}</button>
              )}
              {user && (
                <button type="button" onClick={() => { setMenuOpen(false); logout().catch((error) => setNotice(error.message)) }} className="rounded-lg px-3 py-3 text-left hover:bg-emerald-50 sm:hidden">{t('logout')}</button>
              )}
            </div>
          </nav>
        )}
      </header>

      <main>

        {/* Hero Section */}
        <section className="relative overflow-hidden bg-[#075b43]">
          <div className="pointer-events-none absolute -right-24 -top-32 h-[450px] w-[450px] rounded-full border-[75px] border-emerald-300/10" />
          <div className="pointer-events-none absolute -bottom-60 -left-20 h-[500px] w-[500px] rounded-full border-[80px] border-emerald-300/10" />

          <div className="relative mx-auto grid max-w-[1440px] items-center gap-8 px-4 py-10 sm:px-5 md:gap-10 md:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:px-8">

            <div>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-white/10 px-4 py-2 text-xs font-semibold text-emerald-100">
                <span className="h-2 w-2 rounded-full bg-lime-300" />
                {t('platformTag')}
              </div>

              <h2 className="max-w-3xl text-[32px] font-extrabold leading-[1.3] tracking-tight text-white sm:text-4xl sm:leading-[1.35] md:text-5xl lg:text-[58px]">
                {t('heroTitle')}
              </h2>

              <p className="mt-4 max-w-xl text-base leading-7 text-emerald-100/85 sm:mt-6 sm:leading-8 md:text-lg">
                {t('heroDescription')}
              </p>

              {/* Search Box */}
              <div className="mt-7 rounded-2xl bg-white p-2 shadow-2xl sm:mt-9">
                <div className="grid gap-2 md:grid-cols-[1fr_0.8fr_auto]">

                  <div className="flex items-center gap-3 rounded-xl px-4 py-3">
                    <span className="text-xl text-[#07865e]">⌕</span>
                    <div className="min-w-0 flex-1">
                      <label className="block text-[11px] font-bold text-slate-400">
                        {t('workType')}
                      </label>
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t('workPlaceholder')}
                        className="w-full bg-transparent text-sm font-semibold text-slate-800 outline-none placeholder:font-normal"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border-t border-slate-100 px-4 py-3 md:border-l md:border-t-0">
                    <span className="text-lg text-[#07865e]">⌖</span>
                    <div className="min-w-0 flex-1">
                      <label className="block text-[11px] font-bold text-slate-400">
                        {t('workArea')}
                      </label>
                      <select
                        value={selectedAreas[0] || ''}
                        onChange={(event) => { setSelectedAreas(event.target.value ? [event.target.value] : []); setLocationCoordinates(null); setLocationMessage('') }}
                        className="w-full bg-transparent text-sm font-semibold text-slate-700 outline-none"
                      >
                        <option value="">{t('allAreas')}</option>
                        {AREAS.map((area) => <option key={area.bn} value={area.bn}>{language === 'bn' ? area.bn : area.en}</option>)}
                      </select>
                    </div>
                  </div>

                  <button
                    onClick={async () => {
                      if (selectedAreas.length) await searchByTypedLocation()
                      document.getElementById('workers')?.scrollIntoView({ behavior: 'smooth' })
                    }}
                    className="rounded-xl bg-[#07865e] px-8 py-4 text-sm font-bold text-white transition hover:bg-[#066c4d]"
                  >
                    {t('search')}
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={searchByCurrentLocation} disabled={locationBusy} className="w-full rounded-lg border border-white/35 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-60 sm:w-auto sm:py-2">
                  {locationBusy ? t('pleaseWait') : t('useCurrentLocation')}
                </button>
                {locationMessage && <span role="status" className="text-xs text-emerald-50">{typeof locationMessage === 'string' ? locationMessage : locationMessage[language]}</span>}
              </div>

              <div className="mt-7 flex flex-wrap gap-x-7 gap-y-3 text-xs font-medium text-emerald-100">
                <span>✓ {t('easySearch')}</span>
                <span>✓ {t('directContact')}</span>
                <span>✓ {t('agentSupport')}</span>
              </div>
            </div>

            <div className="relative block">
              <div className="rounded-[32px] border border-white/15 bg-white/10 p-3 sm:p-5 backdrop-blur-sm">
                <img
                  src="/images/chattogram-hero.png"
                  alt={t('heroImageAlt')}
                  loading="eager"
                  fetchPriority="high"
                  className="h-[230px] w-full rounded-[24px] object-cover object-center sm:h-[300px] lg:h-[350px]"
                />
                <div className="mt-4 rounded-2xl bg-white p-4">
                  <p className="text-xs font-semibold text-slate-400">
                    {t('trustedPlatform')}
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-[#07865e]">
                    {t('brandName')}, {t('chattogram')}
                  </p>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* Workers */}
        <section id="workers" className="border-y border-slate-100 bg-white py-10 sm:py-16">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-5 lg:px-8">

            <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[2px] text-[#07865e]">
                  {t('professionals')}
                </p>
                <h2 className="text-2xl font-extrabold text-slate-900 md:text-3xl">
                  {t('availableWorkers')}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  {t('workersDescription')}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { label: t('everyWorker'), value: 'সব' },
                  { label: t('directWorkers'), value: 'Direct' },
                  { label: t('agentManaged'), value: 'Managed' },
                ].map((tab) => (
                  <button
                    key={tab.value}
                    onClick={() => setWorkerType(tab.value)}
                    className={`rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                      workerType === tab.value
                        ? 'bg-[#07865e] text-white shadow-md'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filters */}
            <div className="chip-strip mb-6 flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedCategory('সব')}
                className={`rounded-full px-4 py-2 text-xs font-bold ${
                  selectedCategory === 'সব'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {t('categoryAll')}
              </button>

              {categoryOptions.map((category) => (
                <button
                  key={category.en}
                  onClick={() => setSelectedCategory(category.en)}
                  className={`rounded-full px-4 py-2 text-xs font-bold ${
                    selectedCategory === category.en
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {categoryName(category, language)}
                </button>
              ))}
            </div>

            {/* Location Filter */}
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <label className="text-sm font-bold text-slate-600">
                {t('area')}
              </label>
              <div className="chip-strip flex flex-wrap gap-2">
                {AREAS.map((area) => {
                  const selected = selectedAreas.includes(area.bn)
                  return (
                    <button
                      key={area.bn}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleSelectedArea(area.bn)}
                      className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${selected ? 'bg-[#07865e] text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                    >
                      {language === 'bn' ? area.bn : area.en}
                    </button>
                  )
                })}
              </div>
              <button type="button" onClick={searchByTypedLocation} disabled={locationBusy} className="rounded-xl border border-emerald-200 px-4 py-2.5 text-xs font-bold text-[#07865e] disabled:opacity-50">
                {t('findArea')}
              </button>
              <button type="button" onClick={searchByCurrentLocation} disabled={locationBusy} className="rounded-xl border border-emerald-200 px-4 py-2.5 text-xs font-bold text-[#07865e] disabled:opacity-50">
                {t('useGps')}
              </button>
              {locationCoordinates && (
                <button type="button" onClick={() => { setLocationCoordinates(null); setLocationMessage('') }} className="rounded-xl border border-emerald-200 px-4 py-2.5 text-xs font-bold text-[#07865e]">
                  {t('clearGps')}
                </button>
              )}

              <button
                onClick={resetFilters}
                className="text-xs font-bold text-[#07865e] hover:underline"
              >
                {t('resetFilters')}
              </button>
            </div>

            <div className="mb-6 flex flex-wrap items-end gap-3">
              <label className="min-w-[130px] flex-1 text-xs font-bold text-slate-600 sm:flex-none">
                {t('minWage')}
                <input
                  type="number"
                  min="0"
                  value={minWage}
                  onChange={(event) => setMinWage(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm sm:w-36 sm:py-2"
                />
              </label>
              <label className="min-w-[130px] flex-1 text-xs font-bold text-slate-600 sm:flex-none">
                {t('maxWage')}
                <input
                  type="number"
                  min="0"
                  value={maxWage}
                  onChange={(event) => setMaxWage(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm sm:w-36 sm:py-2"
                />
              </label>
              <label className="min-w-[130px] flex-1 text-xs font-bold text-slate-600 sm:flex-none">
                {t('availability')}
                <select
                  value={availability}
                  onChange={(event) => setAvailability(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm sm:w-auto sm:py-2"
                >
                  <option value="">{t('allAvailability')}</option>
                  <option value="AVAILABLE">{t('available')}</option>
                  <option value="BUSY">{t('busy')}</option>
                  <option value="UNAVAILABLE">{t('unavailable')}</option>
                </select>
              </label>
              <label className="min-w-[130px] flex-1 text-xs font-bold text-slate-600 sm:flex-none">
                {t('sortBy')}
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm sm:w-auto sm:py-2"
                >
                  <option value="newest">{t('newest')}</option>
                  <option value="wage-asc">{t('wageAscending')}</option>
                  <option value="wage-desc">{t('wageDescending')}</option>
                  <option value="rating-desc">{t('topRated')}</option>
                </select>
              </label>
            </div>

            {catalogError && !workerError && (
              <p role="alert" className="mb-4 text-sm text-amber-700">{translateError(catalogError, language)}</p>
            )}

            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                {t('found')}{' '}
                <strong className="text-slate-800">
                  {formatNumber(pagination.total, language)}
                </strong>{' '}
                {t('workersSuffix')}
              </p>
            </div>

            {workerError ? (
              <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-5 py-8 text-center">
                <p className="font-bold text-red-800">{t('errorTitle')}</p>
                <p className="mt-2 text-sm text-red-700">{translateError(workerError, language)}</p>
                <button
                  onClick={() => setReloadWorkers((value) => value + 1)}
                  className="mt-4 rounded-xl bg-[#07865e] px-5 py-3 text-sm font-bold text-white"
                >
                  {t('retry')}
                </button>
              </div>
            ) : loadingWorkers && page === 1 ? (
              <div role="status" className="rounded-2xl border border-slate-200 bg-slate-50 py-16 text-center text-sm font-semibold text-slate-500">
                {t('loading')}
              </div>
            ) : workerList.length > 0 ? (
              <div className="worker-grid grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {workerList.map((worker) => (
                  <article
                    key={worker.id || worker._id}
                    className="worker-card group rounded-2xl border border-slate-200 bg-white p-4 transition duration-200 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-xl sm:p-5"
                  >
                    <div className="worker-card-head flex items-start gap-4">
                      {worker.profileImage ? (
                        <img
                          src={worker.profileImage}
                          alt={worker.name}
                          className="worker-avatar h-[68px] w-[68px] shrink-0 rounded-2xl border border-slate-100 object-cover"
                        />
                      ) : (
                        <div aria-hidden="true" className="worker-avatar flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-2xl font-bold text-emerald-700">
                          {worker.name?.trim().charAt(0) || 'শ'}
                        </div>
                      )}

                      <div className="worker-meta min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="worker-name font-extrabold text-slate-900">
                            {worker.name}
                          </h3>
                        </div>

                        <p className="worker-profession mt-1 text-sm font-semibold text-[#07865e]">
                          {professionName(worker.profession, language)}
                        </p>

                        <p className="worker-area mt-2 text-xs text-slate-500">
                          ⌖ {worker.workingAreas?.[0] ? `${areaName(worker.workingAreas[0], language)} · ` : ''}{t('chattogram')}
                        </p>
                        {Number.isFinite(worker.distanceMeters) && <p className="mt-1 text-xs font-semibold text-[#07865e]">{t('distance')}: {formatNumber((worker.distanceMeters / 1000).toFixed(1), language)} {t('distanceUnit')}</p>}
                        {worker.experienceYears > 0 && <p className="mt-1 text-xs text-slate-500">{formatNumber(worker.experienceYears, language)} {t('yearsExperience')}</p>}
                      </div>
                    </div>

                    {worker.bio && <p className="worker-bio mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{worker.bio}</p>}
                    {worker.skills?.length > 0 && <div className="worker-skills mt-3 flex flex-wrap gap-1.5">{worker.skills.slice(0, 3).map(skill => <span key={skill} className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">{skillName(skill, language)}</span>)}</div>}

                    <div className="worker-card-mid my-4 flex flex-wrap items-center justify-between gap-2 border-y border-slate-100 py-3">
                      {!worker.isAgentManaged ? (
                        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                          {t('directWorker')}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                          {t('agentManagedWorker')}
                        </span>
                      )}

                      <span className="text-sm font-bold text-slate-800">
                        {worker.reviewCount > 0 ? (
                          <>
                            <span className="text-amber-400">★</span>{' '}
                            {formatNumber(Number(worker.ratingAverage).toFixed(1), language)}
                            <span className="worker-rating-count ml-1 text-xs font-normal text-slate-400">
                              ({formatNumber(worker.reviewCount, language)} {t('completedJobs')})
                            </span>
                          </>
                        ) : <span className="text-xs font-normal text-slate-400">{t('reviewPending')}</span>}
                      </span>
                    </div>

                    <button
                      onClick={() => openReviews(worker)}
                      className="worker-reviews-link mb-4 text-xs font-bold text-[#07865e] hover:underline"
                    >
                      {t('seeReviews')}
                    </button>

                    <div className="worker-card-foot flex items-end justify-between gap-3">
                      <div className="worker-wage">
                        <p className="worker-wage-label text-xs text-slate-400">
                          {t('dailyWage')}
                        </p>
                        <p className="worker-wage-amount mt-1 text-xl font-bold text-slate-900">
                          ৳ {formatNumber(worker.expectedWage, language)}
                          <span className="ml-1 text-sm font-normal text-slate-500">
                            {t('perDay')}
                          </span>
                        </p>
                      </div>

                      <button
                        onClick={() => openBooking(worker)}
                        className="worker-hire shrink-0 rounded-xl bg-[#07865e] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#066c4d] sm:px-5"
                      >
                        {t('hire')}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : loadingWorkers ? (
              <div role="status" className="rounded-2xl border border-slate-200 bg-slate-50 py-16 text-center text-sm font-semibold text-slate-500">
                {t('loading')}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 py-16 text-center">
                <p className="text-lg font-bold text-slate-700">
                  {t('noWorkers')}
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  {t('noWorkersHelp')}
                </p>
                <button
                  onClick={resetFilters}
                  className="mt-5 rounded-xl bg-[#07865e] px-5 py-3 text-sm font-bold text-white"
                >
                  {t('resetFilters')}
                </button>
              </div>
            )}

            {!workerError && workerList.length > 0 && pagination.page < pagination.pages && (
              <div className="mt-8 text-center">
                <button
                  disabled={loadingWorkers}
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-xl border border-emerald-700 px-5 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-50"
                >
                  {loadingWorkers ? t('loading') : t('allWorkersMore')}
                </button>
              </div>
            )}

          </div>
        </section>

        {/* Featured Workers + Customer Reviews: after Available Workers */}
        <section id="services" className="mx-auto max-w-[1440px] px-4 py-10 sm:px-5 sm:py-12 lg:px-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[2px] text-[#07865e]">{t('featuredEyebrow')}</p>
              <h2 className="text-2xl font-extrabold text-slate-900 md:text-3xl">{t('featuredTitle')}</h2>
              <p className="mt-2 text-sm text-slate-500">{t('featuredDescription')}</p>
            </div>
            <button onClick={() => document.getElementById('workers')?.scrollIntoView({ behavior: 'smooth' })} className="text-sm font-bold text-[#07865e] hover:underline">{t('browseAllWorkers')}</button>
          </div>

          <div className="worker-grid featured-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(featuredWorkers.length ? featuredWorkers : demoWorkers).map((worker, index) => (
              <article key={worker.id || worker._id} className="worker-card featured-card overflow-hidden rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm transition hover:-translate-y-1 hover:border-[#07865e] hover:shadow-lg">
                <div className="worker-card-head flex items-center gap-4">
                  <img
                    src={worker.profileImage || (index % 2 === 0 ? '/images/demo-worker-male.webp' : '/images/demo-worker-female.webp')}
                    alt={t('workerPhotoAlt')}
                    className="worker-avatar h-[76px] w-[76px] shrink-0 rounded-2xl border-[3px] border-[#07865e] bg-white object-cover p-0.5"
                    loading="lazy"
                  />
                  <div className="worker-meta min-w-0">
                    <h3 className="worker-name truncate font-extrabold text-slate-900">{worker.name}</h3>
                    <p className="worker-profession mt-1 text-sm font-semibold text-[#07865e]">{professionName(worker.profession, language)}</p>
                    <p className="worker-area mt-1 text-xs text-slate-500">{worker.workingAreas?.[0] ? areaName(worker.workingAreas[0], language) : t('chattogram')}</p>
                  </div>
                </div>
                <div className="worker-skills mt-4 flex flex-wrap gap-1.5">
                  {(worker.skills?.length ? worker.skills.slice(0, 2) : [worker.category || 'General']).map((skill) => <span key={skill} className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">{skillName(skill, language)}</span>)}
                </div>
                <div className="worker-card-foot mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">{formatNumber(worker.experienceYears || 0, language)} {t('yearsExperience')}</span>
                  <span className="worker-wage-amount text-sm font-extrabold text-slate-900">৳{formatNumber(worker.expectedWage || 0, language)}<span className="ml-1 text-[10px] font-medium text-slate-400">{t('perDay')}</span></span>
                </div>
                {Number.isFinite(worker.distanceMeters) && <p className="mt-3 text-xs font-semibold text-[#07865e]">{t('distance')}: {formatNumber((worker.distanceMeters / 1000).toFixed(1), language)} {t('distanceUnit')}</p>}
                {worker.isDemo && <p className="worker-demo-label mt-3 text-[10px] font-bold tracking-wide text-amber-600">{t('demoProfileLabel')}</p>}
                {!worker.isDemo && <button onClick={() => openBooking(worker)} className="worker-hire mt-3 w-full rounded-xl bg-[#07865e] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#066c4d] sm:hidden">{t('hire')}</button>}
              </article>
            ))}
          </div>

          <div className="mt-10 sm:mt-16">
            <div className="mb-7"><p className="mb-2 text-xs font-bold uppercase tracking-[2px] text-[#07865e]">{t('reviewsEyebrow')}</p><h2 className="text-2xl font-extrabold text-slate-900 md:text-3xl">{t('customerReviews')}</h2><p className="mt-2 text-sm text-slate-500">{t('customerReviewsDescription')}</p></div>
            <div className="review-strip grid gap-4 md:grid-cols-3">{(featuredReviews.length ? featuredReviews.slice(0, 3) : (language === 'bn' ? [
              { _id: 'demo-review-1', customer: { name: 'রহিম আহমেদ' }, rating: 5, comment: 'খুব ভালো সেবা পেয়েছি। কর্মী পেশাদার ছিলেন এবং সময়মতো কাজ শেষ করেছেন।', worker: { profession: 'ইলেকট্রিশিয়ান' } },
              { _id: 'demo-review-2', customer: { name: 'নুসরাত জাহান' }, rating: 5, comment: 'খুব সহায়ক ও নির্ভরযোগ্য সেবা। সব মিলিয়ে আমি সন্তুষ্ট।', worker: { profession: 'প্লাম্বার' } },
              { _id: 'demo-review-3', customer: { name: 'তানভীর হাসান' }, rating: 5, comment: 'যোগাযোগ ও কাজের মান দুটোই ভালো। আমি এই সেবার সুপারিশ করব।', worker: { profession: 'পরিচ্ছন্নতাকর্মী' } },
            ] : [
              { _id: 'demo-review-1', customer: { name: 'Rahim Ahmed' }, rating: 5, comment: 'Excellent service. The worker was professional and completed the work on time.', worker: { profession: 'Electrician' } },
              { _id: 'demo-review-2', customer: { name: 'Nusrat Jahan' }, rating: 5, comment: 'Very helpful and reliable service. I am satisfied with the overall experience.', worker: { profession: 'Plumber' } },
              { _id: 'demo-review-3', customer: { name: 'Tanvir Hasan' }, rating: 5, comment: 'Great communication and quality work. I would recommend this service.', worker: { profession: 'Home Cleaner' } },
            ])).map((review) => <article key={review._id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between gap-3"><p className="font-bold text-slate-800">{review.customer?.name || t('reviewBy')}</p><span className="text-sm font-bold text-amber-500">{'★'.repeat(Number(review.rating) || 5)} <span className="text-slate-500">{formatNumber(Number(review.rating || 5).toFixed(1), language)}</span></span></div><p className="mt-3 text-sm leading-6 text-slate-600">“{review.comment}”</p><p className="mt-3 text-xs font-semibold text-slate-400">{professionName(review.worker?.profession || '', language)}</p>{!featuredReviews.length && <p className="mt-3 text-[10px] font-bold tracking-wider text-amber-600">{t('demoReviewLabel')}</p>}</article>)}</div>
          </div>
          {user && ['CUSTOMER', 'WORKER'].includes(user.role) && <div className="mt-16 rounded-3xl bg-[#eaf6f0] p-6 md:p-8"><div className="flex flex-col justify-between gap-5 md:flex-row md:items-center"><div><p className="text-xs font-bold uppercase tracking-[2px] text-[#07865e]">{t('yourSpace')}</p><h2 className="mt-2 text-2xl font-extrabold text-slate-900">{t('welcome')}, {user.name}</h2><p className="mt-1 text-sm text-slate-600">{t('yourSpaceDescription')}</p></div><button onClick={openBookingHistory} className="rounded-xl bg-[#07865e] px-5 py-3 text-sm font-bold text-white hover:bg-[#066c4d]">{user.role === 'WORKER' ? t('jobRequests') : t('myBookings')} </button></div></div>}
        </section>

        {/* About */}
        <section id="about" className="mx-auto max-w-[1440px] px-4 py-10 sm:px-5 sm:py-16 lg:px-8">
          <div className="rounded-3xl bg-[#eaf6f0] px-5 py-8 text-center sm:px-6 sm:py-12 md:px-12">
            <p className="text-xs font-bold uppercase tracking-[2px] text-[#07865e]">
              {t('about')}
            </p>
            <h2 className="mt-3 text-2xl font-extrabold text-slate-900 md:text-3xl">
              {t('aboutTitle')}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600">
              {t('aboutDescription')}
            </p>
            <h3 className="mt-8 text-xl font-extrabold text-slate-900">
              {t('aboutStoryTitle')}
            </h3>
            {(Array.isArray(t('aboutStory')) ? t('aboutStory') : []).map((paragraph) => (
              <p key={paragraph.slice(0, 24)} className="mx-auto mt-4 max-w-2xl text-left text-sm leading-7 text-slate-600">
                {paragraph}
              </p>
            ))}
          </div>
        </section>

      </main>

      <FAQ />
      <Footer onNavigate={(target) => {
        if (target === 'home') { setActiveInfoPage(''); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
        if (target === 'about' || target === 'faq') { setActiveInfoPage(''); document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' }); return }
        setActiveInfoPage(target)
      }} />
      {activeInfoPage && <InfoPage page={activeInfoPage} onClose={() => setActiveInfoPage('')} />}

      {notice && (
        <div role="status" className="fixed bottom-4 left-4 right-4 z-[70] flex items-center gap-4 rounded-xl bg-slate-900 px-5 py-4 text-sm font-semibold text-white shadow-xl sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm">
          <span>{translateError(notice, language)}</span>
          <button aria-label={t('cancel')} onClick={() => setNotice('')} className="text-lg">×</button>
        </div>
      )}

      {authMode && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-3 sm:p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAuthMode('')
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="auth-title" className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6 md:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 id="auth-title" className="text-2xl font-extrabold text-slate-900">
                  {authMode === 'login' ? t('login') : t('register')}
                </h2>
                <p className="mt-1 text-sm text-slate-500">{t('welcome')}</p>
              </div>
              <button type="button" aria-label={t('cancel')} onClick={() => setAuthMode('')} className="rounded-lg px-2 text-2xl text-slate-400 hover:bg-slate-100">×</button>
            </div>
            <form onSubmit={submitAuth} className="space-y-4">
              {authMode === 'register' && (
                <>
                  <label className="block text-sm font-semibold text-slate-700">
                    {t('name')}
                    <input
                      required
                      minLength={2}
                      maxLength={100}
                      autoComplete="name"
                      value={authForm.name}
                      onChange={(event) => setAuthForm({ ...authForm, name: event.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    {t('email')}
                    <input
                      type="email"
                      autoComplete="email"
                      value={authForm.email}
                      onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    {t('accountRole')}
                    <select
                      value={authForm.role}
                      onChange={(event) => setAuthForm({ ...authForm, role: event.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
                    >
                      <option value="CUSTOMER">{t('customer')}</option>
                      <option value="WORKER">{t('worker')}</option>
                      <option value="AGENT">{t('agent')}</option>
                    </select>
                  </label>
                  {authForm.role === 'AGENT' && (
                    <>
                      <label className="block text-sm font-semibold text-slate-700">
                        {t('agentArea')}
                        <select
                          required
                          value={authForm.area}
                          onChange={(event) => setAuthForm({ ...authForm, area: event.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
                        >
                          <option value="">{t('selectArea')}</option>
                          {AREAS.map((area) => <option key={area.bn} value={area.bn}>{language === 'bn' ? area.bn : area.en}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-semibold text-slate-700">
                        {t('organizationName')}
                        <input
                          maxLength={120}
                          value={authForm.organizationName}
                          onChange={(event) => setAuthForm({ ...authForm, organizationName: event.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3"
                        />
                      </label>
                      <label className="block text-sm font-semibold text-slate-700">
                        {t('agentAddress')}
                        <input
                          maxLength={300}
                          value={authForm.address}
                          onChange={(event) => setAuthForm({ ...authForm, address: event.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3"
                        />
                      </label>
                      <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">{t('agentApprovalNote')}</p>
                    </>
                  )}
                </>
              )}
              <PhoneField label={t('phone')} value={authForm.phone} onChange={(value) => setAuthForm({ ...authForm, phone: value })} help={t('phoneHelp')} required />
              <label className="block text-sm font-semibold text-slate-700">
                {t('password')}
                <input
                  required
                  type="password"
                  minLength={authMode === 'register' ? 8 : undefined}
                  maxLength="72"
                  autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                  value={authForm.password}
                  onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3"
                />
              </label>
              {TURNSTILE_SITE_KEY && <div ref={captchaRef} className="flex justify-center" />}
              {authError && <p role="alert" className="text-sm font-semibold text-red-700">{translateError(authError, language)}</p>}
              <button disabled={authBusy} className="w-full rounded-xl bg-[#07865e] px-5 py-3 font-bold text-white disabled:opacity-60">
                {authBusy ? (authMode === 'login' ? t('loggingIn') : t('registering')) : authMode === 'login' ? t('submitLogin') : t('submitRegister')}
              </button>
            </form>
            <button
              onClick={() => { setAuthError(''); setAuthMode(authMode === 'login' ? 'register' : 'login') }}
              className="mt-5 w-full text-sm font-semibold text-[#07865e] hover:underline"
            >
              {authMode === 'login' ? t('switchToRegister') : t('switchToLogin')}
            </button>
          </section>
        </div>
      )}

      {selectedWorker && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-3 sm:p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedWorker(null)
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="booking-title" className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6 md:p-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 id="booking-title" className="text-2xl font-extrabold text-slate-900">{t('bookingTitle')}</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedWorker.name} · {professionName(selectedWorker.profession, language)}</p>
              </div>
              <button type="button" aria-label={t('cancel')} onClick={() => setSelectedWorker(null)} className="rounded-lg px-2 text-2xl text-slate-400 hover:bg-slate-100">×</button>
            </div>
            <form onSubmit={submitBooking} className="space-y-4">
              <label className="block text-sm font-semibold text-slate-700">
                {t('hiringMethod')}
                <select
                  value={hiringMethod}
                  onChange={(event) => setHiringMethod(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
                >
                  {selectedWorker.hasAccount !== false && <option value="DIRECT">{t('directHiring')}</option>}
                  {selectedWorker.isAgentManaged && <option value="AGENT_ASSISTED">{t('agentHiring')}</option>}
                </select>
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                {t('requestedDate')}
                <input
                  type="date"
                  min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                  value={requestedDate}
                  onChange={(event) => setRequestedDate(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3"
                />
              </label>
              <label className="block text-sm font-semibold text-slate-700">
                {t('message')}
                <textarea
                  maxLength="1000"
                  rows="4"
                  value={bookingMessage}
                  onChange={(event) => setBookingMessage(event.target.value)}
                  className="mt-1 w-full resize-y rounded-xl border border-slate-200 px-4 py-3"
                />
              </label>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setSelectedWorker(null)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600">
                  {t('cancel')}
                </button>
                <button disabled={bookingBusy} className="rounded-xl bg-[#07865e] px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
                  {bookingBusy ? t('sendingRequest') : t('sendRequest')}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {reviewTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-3 sm:p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setReviewTarget(null)
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="reviews-title" className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6 md:p-8">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="reviews-title" className="text-xl font-extrabold text-slate-900">{t('reviewsTitle')}</h2>
                <p className="mt-1 text-sm text-slate-500">{reviewTarget.name}</p>
              </div>
              <button type="button" aria-label={t('cancel')} onClick={() => setReviewTarget(null)} className="rounded-lg px-2 text-2xl text-slate-400 hover:bg-slate-100">×</button>
            </div>
            {reviewsBusy ? (
              <p role="status" className="py-8 text-center text-sm text-slate-500">{t('loading')}</p>
            ) : reviewsError ? (
              <p role="alert" className="py-6 text-sm font-semibold text-red-700">{translateError(reviewsError, language)}</p>
            ) : workerReviews.length ? (
              <div className="space-y-3">
                {workerReviews.map((review) => (
                  <article key={review._id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-slate-800">{review.customer?.name || t('reviewBy')}</p>
                      <p className="font-bold text-amber-500">★ {formatNumber(review.rating, language)}</p>
                    </div>
                    {review.comment && <p className="mt-2 text-sm leading-6 text-slate-600">{review.comment}</p>}
                  </article>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">{t('noReviews')}</p>
            )}
          </section>
        </div>
      )}

      {historyOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-3 sm:p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setHistoryOpen(false)
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="history-title" className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6 md:p-8">
            <div className="mb-5 flex items-start justify-between gap-4">
              <h2 id="history-title" className="text-xl font-extrabold text-slate-900">{t('bookingHistory')}</h2>
              <button type="button" aria-label={t('cancel')} onClick={() => setHistoryOpen(false)} className="rounded-lg px-2 text-2xl text-slate-400 hover:bg-slate-100">×</button>
            </div>
            {historyError && <p role="alert" className="mb-4 text-sm font-semibold text-red-700">{translateError(historyError, language)}</p>}
            {historyBusy ? (
              <p role="status" className="py-8 text-center text-sm text-slate-500">{t('loading')}</p>
            ) : bookingHistory.length ? (
              <div className="space-y-4">
                {bookingHistory.map((booking) => {
                  const statusLabels = {
                    PENDING: t('statusPending'),
                    WORKER_CONTACTED: t('statusWorkerContacted'),
                    ACCEPTED: t('statusAccepted'),
                    REJECTED: t('statusRejected'),
                    IN_PROGRESS: t('statusInProgress'),
                    COMPLETED: t('statusCompleted'),
                    CANCELLED: t('statusCancelled'),
                  }
                  const isWorker = user.role === 'WORKER'
                  const isAgent = user.role === 'AGENT'
                  const canRespond = isWorker && ['PENDING', 'WORKER_CONTACTED'].includes(booking.status)
                  const canProgress = isWorker && ['ACCEPTED', 'IN_PROGRESS'].includes(booking.status)
                  const canRelay = isAgent && booking.status === 'PENDING'
                  const canAgentRespond = isAgent && ['PENDING', 'WORKER_CONTACTED'].includes(booking.status)
                  const canAgentProgress = isAgent && ['ACCEPTED', 'IN_PROGRESS'].includes(booking.status)
                  const canCancel = user.role === 'CUSTOMER' && ['PENDING', 'WORKER_CONTACTED', 'ACCEPTED'].includes(booking.status)
                  return (
                    <article key={booking._id} className="rounded-2xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-bold text-slate-900">
                            {isWorker
                              ? booking.customer?.name
                              : booking.worker?.user?.name || booking.worker?.displayName || professionName(booking.worker?.profession, language)}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {professionName(booking.worker?.profession, language)} · {booking.hiringMethod === 'AGENT_ASSISTED' ? t('agentHiring') : t('directHiring')}
                          </p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                          {statusLabels[booking.status] || booking.status}
                        </span>
                      </div>
                      {booking.message && <p className="mt-3 text-sm text-slate-600">{booking.message}</p>}
                      {(canRespond || canProgress || canRelay || canAgentRespond || canAgentProgress || canCancel) && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {canRespond && (
                            <>
                              <button disabled={historyBusy} onClick={() => updateBooking(booking, 'ACCEPTED')} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white">{t('accept')}</button>
                              <button disabled={historyBusy} onClick={() => updateBooking(booking, 'REJECTED')} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{t('reject')}</button>
                            </>
                          )}
                          {canProgress && (
                            <button disabled={historyBusy} onClick={() => updateBooking(booking, booking.status === 'ACCEPTED' ? 'IN_PROGRESS' : 'COMPLETED')} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white">
                              {booking.status === 'ACCEPTED' ? t('startWork') : t('completeWork')}
                            </button>
                          )}
                          {canRelay && <button disabled={historyBusy} onClick={() => updateBooking(booking, 'WORKER_CONTACTED')} className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800">{t('contactWorker')}</button>}
                          {canAgentRespond && (
                            <>
                              <button disabled={historyBusy} onClick={() => updateBooking(booking, 'ACCEPTED')} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white">{t('accept')}</button>
                              <button disabled={historyBusy} onClick={() => updateBooking(booking, 'REJECTED')} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{t('reject')}</button>
                            </>
                          )}
                          {canAgentProgress && (
                            <button disabled={historyBusy} onClick={() => updateBooking(booking, booking.status === 'ACCEPTED' ? 'IN_PROGRESS' : 'COMPLETED')} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white">
                              {booking.status === 'ACCEPTED' ? t('startWork') : t('completeWork')}
                            </button>
                          )}
                          {canCancel && <button disabled={historyBusy} onClick={() => updateBooking(booking, 'CANCELLED')} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{t('cancelBooking')}</button>}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">{t('noBookings')}</p>
            )}
          </section>
        </div>
      )}

      {dashboardOpen && user && (
        <Dashboard user={user} onClose={() => setDashboardOpen(false)} />
      )}

    </div>
  )
}

export default App
