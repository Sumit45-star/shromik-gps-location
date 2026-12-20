import { useState } from 'react'
import { useLanguage } from '../LanguageContext'

const content = {
  bn: {
    eyebrow: 'সাধারণ জিজ্ঞাসা', title: 'আপনার প্রশ্নের উত্তর', intro: 'শ্রমিক প্ল্যাটফর্ম ব্যবহার সম্পর্কে কিছু সাধারণ প্রশ্নের উত্তর।',
    items: [
      ['শ্রমিক প্ল্যাটফর্ম কী?', 'শ্রমিক হলো এমন একটি প্ল্যাটফর্ম যেখানে গ্রাহকরা বিভিন্ন কাজের জন্য দক্ষ কর্মী খুঁজে পেতে পারেন।'],
      ['কীভাবে কর্মী খুঁজব?', 'হোমপেজের সার্চ ও ফিল্টার ব্যবহার করে এলাকা, কাজের ধরন এবং অন্যান্য তথ্য অনুযায়ী কর্মী খুঁজুন।'],
      ['কীভাবে বুকিং করব?', 'পছন্দের কর্মীর প্রোফাইল থেকে বুকিং অনুরোধ পাঠান। বুকিংয়ের জন্য লগইন করা প্রয়োজন।'],
      ['আমি কি কর্মী হিসেবে নিবন্ধন করতে পারি?', 'হ্যাঁ। নিবন্ধনের সময় কর্মী অ্যাকাউন্ট নির্বাচন করে প্রয়োজনীয় তথ্য দিন।'],
      ['এজেন্ট-পরিচালিত কর্মী বলতে কী বোঝায়?', 'কিছু কর্মী এজেন্টের সহায়তায় কাজ করেন। এমন কর্মীর ক্ষেত্রে বুকিংয়ের সময় এজেন্ট-সহায়তাপ্রাপ্ত পদ্ধতি দেখা যেতে পারে।'],
      ['আমার বুকিং কোথায় দেখব?', 'লগইন করার পর আমার বুকিং অংশ থেকে আপনার বুকিংয়ের অবস্থা দেখতে পারবেন।'],
      ['ভাষা পরিবর্তন করা যাবে?', 'হেডারের ভাষা নির্বাচন থেকে বাংলা অথবা ইংরেজি বেছে নিতে পারবেন।'],
      ['সমস্যা হলে কী করব?', 'নিচের যোগাযোগ বা অভিযোগ বাক্স পেজ ব্যবহার করে আমাদের জানাতে পারবেন।']
    ]
  },
  en: {
    eyebrow: 'FAQ', title: 'Frequently asked questions', intro: 'Helpful answers about using the Shromik platform.',
    items: [
      ['What is Shromik?', 'Shromik helps customers find skilled workers for different services.'],
      ['How do I find a worker?', 'Use the homepage search and filters to find workers by area, service category and other details.'],
      ['How can I book a worker?', 'Send a booking request from the worker listing. You need to be logged in to book.'],
      ['Can I register as a worker?', 'Yes. Select the Worker account type during registration and provide the required details.'],
      ['What is an agent-managed worker?', 'Some workers are supported by agents. An agent-assisted booking option may be available for those workers.'],
      ['Where can I see my bookings?', 'After logging in, open My Bookings to check your booking status.'],
      ['Can I change the language?', 'Choose Bangla or English from the language selector in the header.'],
      ['How can I report a problem?', 'Use the Contact Us or Complaint Box page in the footer to let us know.']
    ]
  }
}

export default function FAQ() {
  const { language } = useLanguage()
  const [openIndex, setOpenIndex] = useState(0)
  const copy = content[language] || content.bn
  return (
    <section id="faq" className="bg-white px-4 py-10 sm:px-5 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 text-center">
          <p className="text-xs font-bold uppercase tracking-[2px] text-[#07865e]">{copy.eyebrow}</p>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900 md:text-3xl">{copy.title}</h2>
          <p className="mt-3 text-sm text-slate-500">{copy.intro}</p>
        </div>
        <div className="space-y-3">
          {copy.items.map(([question, answer], index) => (
            <article key={question} className="overflow-hidden rounded-2xl border border-slate-200 bg-[#fbfdfc]">
              <button type="button" aria-expanded={openIndex === index} onClick={() => setOpenIndex(openIndex === index ? -1 : index)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-bold text-slate-800 hover:text-[#07865e]">
                <span>{question}</span><span aria-hidden="true" className="text-xl text-[#07865e]">{openIndex === index ? '−' : '+'}</span>
              </button>
              {openIndex === index && <p className="border-t border-slate-100 px-5 py-4 text-sm leading-7 text-slate-600">{answer}</p>}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
