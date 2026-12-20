import { useLanguage } from '../LanguageContext'

export default function Footer({ onNavigate }) {
  const { language } = useLanguage()
  const bn = language === 'bn'
  const links = [
    { id: 'home', label: bn ? 'হোম' : 'Home' },
    { id: 'about', label: bn ? 'আমাদের সম্পর্কে' : 'About Us' },
    { id: 'faq', label: bn ? 'সাধারণ জিজ্ঞাসা' : 'FAQ' },
  ]
  const support = [
    { id: 'privacy', label: bn ? 'গোপনীয়তা নীতি' : 'Privacy Policy' },
    { id: 'terms', label: bn ? 'ব্যবহারের শর্তাবলি' : 'Terms & Conditions' },
    { id: 'complaint', label: bn ? 'অভিযোগ বাক্স' : 'Complaint Box' },
    { id: 'contact', label: bn ? 'যোগাযোগ' : 'Contact Us' },
  ]
  return (
    <footer className="bg-[#075b43] px-4 pb-6 pt-10 text-white sm:px-5 sm:pt-12 lg:px-8">
      <div className="mx-auto grid max-w-[1440px] gap-9 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <h2 className="text-2xl font-extrabold">{bn ? 'শ্রমিক' : 'Shromik'}<span className="text-emerald-300">.</span></h2>
          <p className="mt-3 max-w-xs text-sm leading-7 text-emerald-50/80">{bn ? 'দক্ষ কর্মী খুঁজে পাওয়া এবং কাজের সুযোগ তৈরি করার একটি সহজ প্ল্যাটফর্ম।' : 'A simple platform to find skilled workers and connect people with work opportunities.'}</p>
        </div>
        <div>
          <h3 className="font-bold">{bn ? 'দ্রুত লিংক' : 'Quick Links'}</h3>
          <ul className="mt-4 space-y-3 text-sm text-emerald-50/80">{links.map((item) => <li key={item.id}><button type="button" onClick={() => onNavigate(item.id)} className="inline-block py-1 hover:text-white">{item.label}</button></li>)}</ul>
        </div>
        <div>
          <h3 className="font-bold">{bn ? 'নীতি ও সহায়তা' : 'Policies & Support'}</h3>
          <ul className="mt-4 space-y-3 text-sm text-emerald-50/80">{support.map((item) => <li key={item.id}><button type="button" onClick={() => onNavigate(item.id)} className="inline-block py-1 hover:text-white">{item.label}</button></li>)}</ul>
        </div>
        <div>
          <h3 className="font-bold">{bn ? 'যোগাযোগ' : 'Contact'}</h3>
          <p className="mt-4 text-sm leading-7 text-emerald-50/80">{bn ? 'চট্টগ্রাম, বাংলাদেশ' : 'Chattogram, Bangladesh'}</p>
          <p className="text-sm text-emerald-50/80">{bn ? 'যোগাযোগের জন্য যোগাযোগ পেজ দেখুন।' : 'Please use the Contact Us page to reach us.'}</p>
        </div>
      </div>
      <div className="mx-auto mt-10 max-w-[1440px] border-t border-white/15 pt-5 text-center text-xs text-emerald-50/70">{bn ? `© ${String(new Date().getFullYear()).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])} শ্রমিক। সর্বস্বত্ব সংরক্ষিত।` : `© ${new Date().getFullYear()} Shromik. All rights reserved.`}</div>
    </footer>
  )
}
