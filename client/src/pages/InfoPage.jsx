import { useState } from 'react'
import { useLanguage } from '../LanguageContext'

const copy = {
  bn: {
    about: ['আমাদের সম্পর্কে', 'শ্রমিক একটি ডিজিটাল প্ল্যাটফর্ম, যার লক্ষ্য গ্রাহকদের প্রয়োজনীয় সেবার জন্য দক্ষ কর্মীর সঙ্গে যুক্ত করা। সহজ অনুসন্ধান, কর্মীর তথ্য এবং বুকিং ব্যবস্থার মাধ্যমে কাজ খোঁজা ও সেবা নেওয়ার প্রক্রিয়াকে সহজ করাই আমাদের উদ্দেশ্য।'],
    privacy: ['গোপনীয়তা নীতি', 'শ্রমিক অ্যাকাউন্ট ও সেবা পরিচালনার জন্য প্রয়োজনীয় তথ্য ব্যবহার করতে পারে। আপনার তথ্য নিরাপদ রাখার জন্য যুক্তিসঙ্গত ব্যবস্থা নেওয়া উচিত। এই নীতির চূড়ান্ত সংস্করণ প্রকাশের আগে প্রকৃত ডেটা সংগ্রহ, সংরক্ষণ, ব্যবহার এবং মুছে ফেলার পদ্ধতির সঙ্গে মিলিয়ে পর্যালোচনা করতে হবে।'],
    terms: ['ব্যবহারের শর্তাবলি', 'শ্রমিক ব্যবহার করে আপনি সঠিক তথ্য দেওয়ার এবং অন্য ব্যবহারকারীর সঙ্গে সম্মানজনক আচরণ করার সম্মতি দিচ্ছেন। কর্মী নিয়োগ বা সেবা গ্রহণের আগে কাজের পরিধি, সময় ও পারিশ্রমিক সরাসরি নিশ্চিত করুন। এই শর্তাবলি প্রকাশের আগে প্ল্যাটফর্মের প্রকৃত কার্যপ্রণালির সঙ্গে মিলিয়ে আইনগতভাবে পর্যালোচনা করা প্রয়োজন।'],
    complaint: ['অভিযোগ বাক্স', 'প্ল্যাটফর্ম ব্যবহারে কোনো সমস্যা বা অভিযোগ থাকলে নিচের ফর্মে জানান।'],
    contact: ['যোগাযোগ', 'কোনো প্রশ্ন বা সহায়তার প্রয়োজন হলে নিচের ফর্মে বার্তা পাঠান।']
  },
  en: {
    about: ['About Shromik', 'Shromik is a digital platform that connects customers with skilled workers for everyday services. Our goal is to make finding workers and requesting services easier through search, worker information and booking tools.'],
    privacy: ['Privacy Policy', 'Shromik may use information needed to operate accounts and platform services. Reasonable safeguards should be used to protect user information. Before publication, this draft must be reviewed against the actual data collection, storage, use and deletion practices.'],
    terms: ['Terms & Conditions', 'By using Shromik, you agree to provide accurate information and treat other users respectfully. Confirm the scope, timing and payment directly before arranging a service. These draft terms should be legally reviewed and aligned with the platform’s actual operations before publication.'],
    complaint: ['Complaint Box', 'Tell us about a problem or complaint using the form below.'],
    contact: ['Contact Us', 'Send us a message if you have a question or need assistance.']
  }
}

export default function InfoPage({ page, onClose }) {
  const { language } = useLanguage()
  const [form, setForm] = useState({ name: '', email: '', message: '' })
  const [sent, setSent] = useState(false)
  const data = (copy[language] || copy.bn)[page]
  if (!data) return null
  const isForm = page === 'complaint' || page === 'contact'
  const update = (event) => setForm((old) => ({ ...old, [event.target.name]: event.target.value }))
  const bn = language === 'bn'
  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-slate-950/50 p-3 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="info-page-title">
      <section className="mx-auto my-4 w-full max-w-2xl rounded-3xl bg-white p-5 shadow-2xl sm:my-8 sm:p-6 md:p-9">
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 id="info-page-title" className="text-2xl font-extrabold text-slate-900">{data[0]}</h2>
          <button type="button" onClick={onClose} aria-label={bn ? 'বন্ধ করুন' : 'Close'} className="rounded-xl px-3 py-1 text-2xl text-slate-500 hover:bg-slate-100">×</button>
        </div>
        <p className="text-sm leading-8 text-slate-600">{data[1]}</p>
        {isForm && <form className="mt-6 space-y-4" onSubmit={(event) => { event.preventDefault(); setSent(true) }}>
          <label className="block text-sm font-semibold text-slate-700">{bn ? 'আপনার নাম' : 'Your name'}<input required name="name" value={form.name} onChange={update} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3" /></label>
          <label className="block text-sm font-semibold text-slate-700">{bn ? 'ইমেইল' : 'Email'}<input required type="email" name="email" value={form.email} onChange={update} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3" /></label>
          <label className="block text-sm font-semibold text-slate-700">{bn ? 'বার্তা' : 'Message'}<textarea required rows="5" maxLength="2000" name="message" value={form.message} onChange={update} className="mt-1 w-full rounded-xl border border-slate-200 px-4 py-3" /></label>
          <button className="rounded-xl bg-[#07865e] px-5 py-3 text-sm font-bold text-white hover:bg-[#066c4d]">{bn ? 'জমা দিন' : 'Submit'}</button>
          {sent && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-800">{bn ? 'এটি এখনো সার্ভারে পাঠানো হয়নি। সার্ভারের সঙ্গে সংযোগ যুক্ত হলে ফর্মটি কাজ করবে।' : 'This form has not been sent to a server. It will work after a backend API is connected.'}</p>}
        </form>}
        {(page === 'privacy' || page === 'terms') && <p className="mt-5 rounded-xl bg-amber-50 p-4 text-xs leading-6 text-amber-800">{bn ? 'নোট: এটি খসড়া কনটেন্ট। প্রকাশের আগে প্রকৃত নীতিমালা অনুযায়ী যাচাই করুন।' : 'Note: This is draft content. Review it against the actual policy before publishing.'}</p>}
      </section>
    </div>
  )
}
