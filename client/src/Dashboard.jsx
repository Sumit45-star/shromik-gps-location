import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { useAuth } from './AuthContext'
import { AREAS, canonicalAreaName } from './areas'
import { PROFESSIONS, SKILLS, normalizeProfession, normalizeSkill } from './catalog'
import { isValidBdPhone } from './phone'
import { ChipMultiSelect, OptionSelect, PhoneField } from './OptionFields'
import ChatPanel from './ChatPanel'

const professionOptions = PROFESSIONS.map((item) => ({ value: item.en, bn: item.bn, en: item.en }))
const skillOptions = SKILLS.map((item) => ({ value: item.en, bn: item.bn, en: item.en }))
const areaOptions = AREAS.map((item) => ({ value: item.bn, bn: item.bn, en: item.en }))
const canonicalList = (values, normalizeOne) => [...new Set((values || []).map(normalizeOne).filter(Boolean))]
import { useLanguage } from './LanguageContext'
import { areaName, formatNumber, professionName, roleName, translateError } from './translations'

const statusKeys = {
  PENDING: 'statusPending', WORKER_CONTACTED: 'statusWorkerContacted', ACCEPTED: 'statusAccepted',
  REJECTED: 'statusRejected', IN_PROGRESS: 'statusInProgress', COMPLETED: 'statusCompleted', CANCELLED: 'statusCancelled',
}

const copy = {
  bn: {
    platform: 'শ্রমিক প্ল্যাটফর্ম', adminTitle: 'প্রশাসকের ড্যাশবোর্ড', workerTitle: 'কর্মীর ড্যাশবোর্ড',
    agentTitle: 'এজেন্টের ড্যাশবোর্ড', customerTitle: 'গ্রাহকের ড্যাশবোর্ড', welcome: 'স্বাগতম', user: 'ব্যবহারকারী',
    refresh: 'আবার লোড করুন', backHome: 'হোমে ফিরুন', loading: 'ড্যাশবোর্ড লোড হচ্ছে…',
    totalUsers: 'মোট ব্যবহারকারী', workers: 'কর্মী', bookings: 'বুকিং', pendingReviews: 'অপেক্ষমাণ রিভিউ', pendingAgents: 'অপেক্ষমাণ এজেন্ট',
    userManagement: 'ব্যবহারকারী ব্যবস্থাপনা', workerVerification: 'কর্মী যাচাই', agentApproval: 'এজেন্ট অনুমোদন',
    reviewModeration: 'রিভিউ যাচাই', allBookings: 'সাম্প্রতিক সব বুকিং',
    noUsers: 'কোনো ব্যবহারকারী পাওয়া যায়নি।', noWorkers: 'কোনো কর্মীর প্রোফাইল পাওয়া যায়নি।',
    noAgents: 'কোনো এজেন্ট পাওয়া যায়নি।', noPendingReviews: 'অপেক্ষমাণ কোনো রিভিউ নেই।', noBookingsFound: 'কোনো বুকিং পাওয়া যায়নি।',
    activate: 'চালু করুন', deactivate: 'বন্ধ করুন', userActivated: 'ব্যবহারকারী চালু করা হয়েছে।', userDeactivated: 'ব্যবহারকারী বন্ধ করা হয়েছে।',
    verify: 'যাচাই করুন', verified: 'যাচাই করা', workerVerified: 'কর্মী যাচাই করা হয়েছে।', workerUnverified: 'কর্মীর যাচাই তুলে নেওয়া হয়েছে।',
    approve: 'অনুমোদন করুন', approved: 'অনুমোদিত', agentApproved: 'এজেন্ট অনুমোদন করা হয়েছে।', agentApprovalRemoved: 'এজেন্টের অনুমোদন তুলে নেওয়া হয়েছে।',
    reject: 'প্রত্যাখ্যান', reviewApproved: 'রিভিউ অনুমোদন করা হয়েছে।', reviewRejected: 'রিভিউ প্রত্যাখ্যান করা হয়েছে।',
    noComment: 'কোনো লিখিত মতামত নেই।', customer: 'গ্রাহক', worker: 'কর্মী', agent: 'এজেন্ট',
    totalBookings: 'মোট বুকিং', pendingRequests: 'অপেক্ষমাণ অনুরোধ', completedJobs: 'সম্পন্ন কাজ',
    profileTitle: 'ব্যক্তিগত ও পেশাগত প্রোফাইল', visibleToCustomers: 'গ্রাহকরা দেখতে পাবেন',
    profilePhoto: 'প্রোফাইলের ছবি', profilePhotoHelp: 'পরিষ্কার একটি ছবি বেছে নিন। গ্রাহকদের কাছে আপনার কর্মী কার্ডে এটি দেখা যাবে।',
    uploadPhoto: 'ছবি আপলোড করুন', removePhoto: 'ছবি সরান', profilePreview: 'প্রোফাইলের ছবির পূর্বরূপ',
    gpsTitle: 'কর্মীর জিপিএস অবস্থান',
    gpsOnHelp: 'জিপিএস শেয়ারিং চালু আছে। আপনার সরাসরি অবস্থান সংরক্ষিত হচ্ছে, যাতে কাছের গ্রাহকরা দূরত্ব দেখতে পান। যেকোনো সময় বন্ধ করতে পারবেন।',
    gpsOffHelp: 'কাছের গ্রাহকরা যাতে আপনাকে খুঁজে পান, চাইলে সরাসরি অবস্থান শেয়ার করুন। আপনি চালু না করা পর্যন্ত এটি বন্ধ থাকবে।',
    gpsDetecting: 'শনাক্ত করা হচ্ছে…', gpsUpdate: 'জিপিএস অবস্থান হালনাগাদ করুন', gpsTurnOn: 'জিপিএস শেয়ারিং চালু করুন',
    gpsTurnOff: 'জিপিএস শেয়ারিং বন্ধ করুন', gpsLastUpdate: 'সর্বশেষ জিপিএস হালনাগাদ',
    fullName: 'পুরো নাম', phone: 'ফোন নম্বর', email: 'ইমেইল ঠিকানা', category: 'কাজের ধরন',
    profession: 'পেশা / সেবা', expectedWage: 'প্রত্যাশিত দৈনিক মজুরি (৳)', skills: 'দক্ষতা',
    workingAreas: 'কাজের এলাকা', selectOption: 'তালিকা থেকে বেছে নিন',
    chooseMultiple: 'একাধিক বেছে নিতে পারবেন। শুধু তালিকার অপশনই দেওয়া যাবে।',
    phoneHelp: 'শুধু বাংলাদেশের ১১ ডিজিটের মোবাইল নম্বর দিন।',
    invalidPhone: 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন।',
    chooseWorkType: 'কাজের ধরন বেছে নিন।', chooseProfession: 'অন্তত একটি পেশা / সেবা বেছে নিন।',
    chooseArea: 'অন্তত একটি কাজের এলাকা বেছে নিন।', experience: 'অভিজ্ঞতা (বছর)',
    address: 'আপনার ঠিকানা', addressPlaceholder: 'বাসা, সড়ক, এলাকা — যেমন: বাসা ৫, সড়ক ২, পাঁচলাইশ',
    matchedArea: 'মিলে যাওয়া এলাকা', addressHelp: 'বিস্তারিত ঠিকানা গোপন থাকবে। গ্রাহক খোঁজার জন্য উপরের কাজের এলাকাই ব্যবহার হবে।',
    availability: 'কাজের অবস্থা', aboutYou: 'নিজের সম্পর্কে',
    aboutPlaceholder: 'আপনার অভিজ্ঞতা ও কাজ সম্পর্কে গ্রাহকদের জানান…',
    privacyNote: 'আপনার ফোন ও ইমেইল গোপন থাকবে। গ্রাহকরা আপনার নাম, ছবি ও কাজের তথ্য দেখতে পাবেন।',
    saving: 'সংরক্ষণ হচ্ছে…', saveProfile: 'প্রোফাইল সংরক্ষণ করুন',
    jobRequests: 'কাজের অনুরোধ ও কাজের ইতিহাস', managedRequests: 'পরিচালিত বুকিংয়ের অনুরোধ', myBookings: 'আমার বুকিং',
    agentAssisted: 'এজেন্টের মাধ্যমে', directHiring: 'সরাসরি নিয়োগ',
    reviewSubmittedNote: 'প্রশাসকের অনুমোদনের জন্য রিভিউ জমা দেওয়া হয়েছে।',
    rateService: 'সম্পন্ন সেবাটির রেটিং দিন', rating: 'রেটিং', star: 'তারা', stars: 'তারা',
    reviewComment: 'রিভিউয়ের মতামত', reviewPlaceholder: 'ছোট করে রিভিউ লিখুন (ঐচ্ছিক)', submitReview: 'রিভিউ জমা দিন',
    accept: 'গ্রহণ করুন', startWork: 'কাজ শুরু করুন', markCompleted: 'সম্পন্ন হিসেবে চিহ্নিত করুন',
    contactWorker: 'কর্মীর সাথে যোগাযোগ', cancelBooking: 'বুকিং বাতিল করুন', noBookingsYet: 'এখনো কোনো বুকিং নেই।',
    loadFailed: 'ড্যাশবোর্ডের তথ্য লোড করা যায়নি।', profileSaved: 'আপনার ব্যক্তিগত ও পেশাগত প্রোফাইল সংরক্ষণ করা হয়েছে।',
    profileSavedMatched: 'আপনার প্রোফাইল সংরক্ষণ করা হয়েছে। মিলে যাওয়া এলাকা:',
    profileSaveFailed: 'প্রোফাইল সংরক্ষণ করা যায়নি।',
    gpsUnsupported: 'এই ব্রাউজারে জিপিএস অবস্থান চলে না। ঠিকানা নিজে লিখে দিতে পারবেন।',
    gpsWaiting: 'অবস্থানের অনুমতির জন্য অপেক্ষা করা হচ্ছে…',
    gpsOnNotice: 'জিপিএস অবস্থান শেয়ারিং চালু আছে। কাছের গ্রাহকরা আপনার দূরত্ব দেখতে পাবেন।',
    gpsSaveFailed: 'জিপিএস অবস্থান সংরক্ষণ করা যায়নি।',
    gpsDenied: 'অবস্থানের অনুমতি দেওয়া হয়নি। ঠিকানা ও কাজের এলাকা নিজে লিখে দিতে পারবেন।',
    gpsFailed: 'আপনার অবস্থান শনাক্ত করা যায়নি। আবার চেষ্টা করুন অথবা ঠিকানা নিজে লিখুন।',
    gpsOffNotice: 'জিপিএস অবস্থান শেয়ারিং বন্ধ আছে। সংরক্ষিত অবস্থান মুছে ফেলা হয়েছে।',
    gpsOffFailed: 'জিপিএস শেয়ারিং বন্ধ করা যায়নি।',
    imageFailed: 'ছবি আপলোড করা যায়নি।', actionFailed: 'কাজটি করা যায়নি।',
    reviewSubmitted: 'রিভিউ জমা দেওয়া হয়েছে। প্রশাসকের অনুমোদনের পর এটি দেখা যাবে।',
    reviewFailed: 'রিভিউ জমা দেওয়া যায়নি।', bookingUpdated: 'বুকিং হালনাগাদ হয়েছে:',
    chooseImage: 'একটি ছবির ফাইল বেছে নিন।', imageOpenFailed: 'বেছে নেওয়া ছবিটি খোলা যায়নি।',
    agentProfileTitle: 'এজেন্ট প্রোফাইল', agentArea: 'এজেন্টের এলাকা',
    organizationName: 'প্রতিষ্ঠান / সংগঠনের নাম (ঐচ্ছিক)', agentAddress: 'এজেন্টের ঠিকানা (ঐচ্ছিক)',
    createAgentProfile: 'এজেন্ট প্রোফাইল তৈরি করুন',
    agentProfileCreated: 'এজেন্ট প্রোফাইল তৈরি হয়েছে। প্রশাসকের অনুমোদনের জন্য অপেক্ষা করুন।',
    agentPendingApproval: 'আপনার এজেন্ট প্রোফাইল প্রশাসকের অনুমোদনের অপেক্ষায় আছে। অনুমোদন পেলে কর্মী যোগ ও পরিচালনা করতে পারবেন।',
    agentApprovedNote: 'আপনার এজেন্ট প্রোফাইল অনুমোদিত। এখন কর্মী যোগ ও পরিচালনা করতে পারবেন।',
    agentInactiveNote: 'আপনার এজেন্ট প্রোফাইল এখন বন্ধ আছে। প্রশাসকের সাথে যোগাযোগ করুন।',
    managedWorkersCount: 'পরিচালিত কর্মী',
    addWorkerTitle: 'কর্মী যোগ করুন',
    addWorkerHelp: 'যে কর্মীর ফোন বা স্মার্টফোন নেই, তার প্রোফাইল এখান থেকে তৈরি করুন। তার বুকিং আপনার কাছেই আসবে, আপনিই তাকে জানিয়ে দেবেন।',
    workerName: 'কর্মীর নাম', contactPhone: 'যোগাযোগের ফোন নম্বর (ঐচ্ছিক)',
    workerAddress: 'কর্মীর ঠিকানা', workerAbout: 'কর্মী সম্পর্কে',
    workerAboutPlaceholder: 'কর্মীর অভিজ্ঞতা ও কাজ সম্পর্কে লিখুন…',
    consentLabel: 'কর্মী নিজে রাজি হয়েছেন যে আমি তার প্রোফাইল তৈরি ও পরিচালনা করবো।',
    addWorker: 'কর্মী যোগ করুন', addingWorker: 'কর্মী যোগ হচ্ছে…',
    workerAdded: 'কর্মীর প্রোফাইল যোগ করা হয়েছে।', workerAddFailed: 'কর্মীর প্রোফাইল যোগ করা যায়নি।',
    myWorkersTitle: 'আমার অধীন কর্মী', noManagedWorkers: 'এখনো কোনো কর্মী যোগ করা হয়নি।',
    activeState: 'চালু', inactiveState: 'বন্ধ', reactivate: 'আবার চালু করুন',
    workerActivated: 'কর্মীর প্রোফাইল চালু করা হয়েছে।', workerDeactivated: 'কর্মীর প্রোফাইল বন্ধ করা হয়েছে।',
    availabilityUpdated: 'কর্মীর কাজের অবস্থা হালনাগাদ হয়েছে।',
    agentManagedLabel: 'এজেন্ট পরিচালিত', offlineWorkerLabel: 'নিজের অ্যাকাউন্ট নেই',
    customers: 'গ্রাহক', agents: 'এজেন্ট', directWorkers: 'সরাসরি কর্মী',
    agentManagedWorkers: 'এজেন্ট পরিচালিত কর্মী', offlineWorkers: 'অ্যাকাউন্ট ছাড়া কর্মী',
    usersByRole: 'ধরন অনুযায়ী ব্যবহারকারী', workersByType: 'ধরন অনুযায়ী কর্মী',
    bookingsByStatus: 'অবস্থা অনুযায়ী বুকিং', throughAgent: 'এজেন্ট',
    dailyWage: 'দৈনিক মজুরি', takaSuffix: 'টাকা',
  },
  en: {
    platform: 'SHROMIK PLATFORM', adminTitle: 'Admin Dashboard', workerTitle: 'Worker Dashboard',
    agentTitle: 'Agent Dashboard', customerTitle: 'Customer Dashboard', welcome: 'Welcome', user: 'User',
    refresh: 'Refresh', backHome: 'Back to Home', loading: 'Loading dashboard…',
    totalUsers: 'Total Users', workers: 'Workers', bookings: 'Bookings', pendingReviews: 'Pending Reviews', pendingAgents: 'Pending Agents',
    userManagement: 'User Management', workerVerification: 'Worker Verification', agentApproval: 'Agent Approval',
    reviewModeration: 'Review Moderation', allBookings: 'All Recent Bookings',
    noUsers: 'No users found.', noWorkers: 'No worker profiles found.',
    noAgents: 'No agents found.', noPendingReviews: 'No pending reviews.', noBookingsFound: 'No bookings found.',
    activate: 'Activate', deactivate: 'Deactivate', userActivated: 'User activated.', userDeactivated: 'User deactivated.',
    verify: 'Verify', verified: 'Verified', workerVerified: 'Worker verified.', workerUnverified: 'Worker unverified.',
    approve: 'Approve', approved: 'Approved', agentApproved: 'Agent approved.', agentApprovalRemoved: 'Agent approval removed.',
    reject: 'Reject', reviewApproved: 'Review approved.', reviewRejected: 'Review rejected.',
    noComment: 'No written comment.', customer: 'Customer', worker: 'Worker', agent: 'Agent',
    totalBookings: 'Total Bookings', pendingRequests: 'Pending Requests', completedJobs: 'Completed Jobs',
    profileTitle: 'Personal & Professional Profile', visibleToCustomers: 'Visible to customers',
    profilePhoto: 'Profile photo', profilePhotoHelp: 'Choose a clear photo. It will appear on your worker card for customers.',
    uploadPhoto: 'Upload photo', removePhoto: 'Remove photo', profilePreview: 'Profile preview',
    gpsTitle: 'Worker GPS location',
    gpsOnHelp: 'GPS sharing is on. Your live location is saved so nearby customers can see your distance. You can turn it off anytime.',
    gpsOffHelp: 'Share your live location only if you want nearby customers to find you. It stays off until you enable it.',
    gpsDetecting: 'Detecting…', gpsUpdate: 'Update GPS location', gpsTurnOn: 'Turn on GPS sharing',
    gpsTurnOff: 'Turn off GPS sharing', gpsLastUpdate: 'Last GPS update',
    fullName: 'Full name', phone: 'Phone number', email: 'Email address', category: 'Work category',
    profession: 'Profession / service', expectedWage: 'Expected daily wage (৳)', skills: 'Skills',
    workingAreas: 'Working areas', selectOption: 'Choose from the list',
    chooseMultiple: 'You can choose more than one. Only options from the list can be given.',
    phoneHelp: 'Enter an 11-digit Bangladesh mobile number only.',
    invalidPhone: 'Enter a valid 11-digit Bangladesh mobile number.',
    chooseWorkType: 'Choose a work type.', chooseProfession: 'Choose at least one profession / service.',
    chooseArea: 'Choose at least one working area.', experience: 'Experience (years)',
    address: 'Your address', addressPlaceholder: 'House, road, area — e.g. House 5, Road 2, Panchlaish',
    matchedArea: 'Matched area', addressHelp: 'Your detailed address stays private. Customers search by the working areas chosen above.',
    availability: 'Availability', aboutYou: 'About you',
    aboutPlaceholder: 'Tell customers about your experience and the work you do…',
    privacyNote: 'Your phone and email stay private. Customers can see your name, photo and work details.',
    saving: 'Saving…', saveProfile: 'Save Profile',
    jobRequests: 'Job Requests & Work History', managedRequests: 'Managed Booking Requests', myBookings: 'My Bookings',
    agentAssisted: 'Agent assisted', directHiring: 'Direct hiring',
    reviewSubmittedNote: 'Review submitted for admin approval.',
    rateService: 'Rate this completed service', rating: 'Rating', star: 'Star', stars: 'Stars',
    reviewComment: 'Review comment', reviewPlaceholder: 'Write a short review (optional)', submitReview: 'Submit Review',
    accept: 'Accept', startWork: 'Start Work', markCompleted: 'Mark Completed',
    contactWorker: 'Contact Worker', cancelBooking: 'Cancel Booking', noBookingsYet: 'No bookings yet.',
    loadFailed: 'Dashboard data could not be loaded.', profileSaved: 'Your personal and professional profile has been saved.',
    profileSavedMatched: 'Your profile has been saved. Matched area:',
    profileSaveFailed: 'Profile could not be saved.',
    gpsUnsupported: 'This browser does not support GPS location. You can still enter your address manually.',
    gpsWaiting: 'Waiting for location permission…',
    gpsOnNotice: 'GPS location sharing is on. Nearby customers can see your distance.',
    gpsSaveFailed: 'GPS location could not be saved.',
    gpsDenied: 'Location permission was denied. You can still enter your address and working areas manually.',
    gpsFailed: 'Could not detect your location. Try again or enter your address manually.',
    gpsOffNotice: 'GPS location sharing is off. Your stored location has been removed.',
    gpsOffFailed: 'GPS sharing could not be turned off.',
    imageFailed: 'Image upload failed.', actionFailed: 'Action failed.',
    reviewSubmitted: 'Review submitted. It will appear after admin approval.',
    reviewFailed: 'Review submission failed.', bookingUpdated: 'Booking updated:',
    chooseImage: 'Please choose an image file.', imageOpenFailed: 'The selected image could not be opened.',
    agentProfileTitle: 'Agent Profile', agentArea: 'Agent area',
    organizationName: 'Organization name (optional)', agentAddress: 'Agent address (optional)',
    createAgentProfile: 'Create Agent Profile',
    agentProfileCreated: 'Agent profile created. Please wait for admin approval.',
    agentPendingApproval: 'Your agent profile is waiting for admin approval. Once approved, you can add and manage workers.',
    agentApprovedNote: 'Your agent profile is approved. You can now add and manage workers.',
    agentInactiveNote: 'Your agent profile is currently inactive. Please contact the admin.',
    managedWorkersCount: 'Managed workers',
    addWorkerTitle: 'Add a Worker',
    addWorkerHelp: 'Create a profile here for a worker who has no phone or smartphone. Their bookings will come to you, and you will pass the message on.',
    workerName: 'Worker name', contactPhone: 'Contact phone (optional)',
    workerAddress: 'Worker address', workerAbout: 'About the worker',
    workerAboutPlaceholder: 'Write about the worker experience and work…',
    consentLabel: 'The worker has agreed that I will create and manage their profile.',
    addWorker: 'Add Worker', addingWorker: 'Adding worker…',
    workerAdded: 'Worker profile has been added.', workerAddFailed: 'Worker profile could not be added.',
    myWorkersTitle: 'Workers I Manage', noManagedWorkers: 'No workers have been added yet.',
    activeState: 'Active', inactiveState: 'Inactive', reactivate: 'Reactivate',
    workerActivated: 'Worker profile has been activated.', workerDeactivated: 'Worker profile has been deactivated.',
    availabilityUpdated: 'Worker availability has been updated.',
    agentManagedLabel: 'Agent managed', offlineWorkerLabel: 'No own account',
    customers: 'Customers', agents: 'Agents', directWorkers: 'Direct workers',
    agentManagedWorkers: 'Agent-managed workers', offlineWorkers: 'Workers without an account',
    usersByRole: 'Users by Type', workersByType: 'Workers by Type',
    bookingsByStatus: 'Bookings by Status', throughAgent: 'Agent',
    dailyWage: 'Daily wage', takaSuffix: 'taka',
  },
}

const Panel = ({ title, children, action }) => (
  <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">{title}</h2>{action}
    </div>
    {children}
  </section>
)

const resizeProfileImage = (file) => new Promise((resolve, reject) => {
  if (!file || !file.type.startsWith('image/')) return reject(new Error('CHOOSE_IMAGE'))
  const objectUrl = URL.createObjectURL(file)
  const image = new Image()
  image.onload = () => {
    const maxSide = 512
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.width * scale))
    canvas.height = Math.max(1, Math.round(image.height * scale))
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    URL.revokeObjectURL(objectUrl)
    resolve(canvas.toDataURL('image/jpeg', 0.78))
  }
  image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('IMAGE_OPEN_FAILED')) }
  image.src = objectUrl
})

const Metric = ({ label, value, note }) => (
  <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-5">
    <p className="text-xs font-semibold text-slate-500 sm:text-sm">{label}</p>
    <p className="mt-2 text-2xl font-extrabold text-[#07865e] sm:text-3xl">{value}</p>
    {note && <p className="mt-1 text-xs text-slate-400">{note}</p>}
  </div>
)

export default function Dashboard({ user, onClose }) {
  const { updateProfile } = useAuth()
  const { language, t } = useLanguage()
  const c = copy[language] || copy.bn
  const statusText = (status) => (statusKeys[status] ? t(statusKeys[status]) : status)
  const dateText = (value) => new Date(value).toLocaleDateString(language === 'bn' ? 'bn-BD' : 'en-GB')
  const dateTimeText = (value) => new Date(value).toLocaleString(language === 'bn' ? 'bn-BD' : 'en-GB')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [stats, setStats] = useState(null)
  const [bookings, setBookings] = useState([])
  const [users, setUsers] = useState([])
  const [workers, setWorkers] = useState([])
  const [agents, setAgents] = useState([])
  const [reviews, setReviews] = useState([])
  const [reviewDrafts, setReviewDrafts] = useState({})
  const [reviewedBookingIds, setReviewedBookingIds] = useState([])
  const [unreadMessages, setUnreadMessages] = useState(0)
  const [workerProfile, setWorkerProfile] = useState(null)
  const [profileForm, setProfileForm] = useState({ name: user?.name || '', email: user?.email || '', phone: user?.phone || '', category: '', professions: [], skills: [], expectedWage: '0', workingAreas: [], address: '', availability: 'AVAILABLE', bio: '', experienceYears: '0', profileImage: '' })
  const [profileSaving, setProfileSaving] = useState(false)
  const [agentProfile, setAgentProfile] = useState(null)
  const [agentWorkers, setAgentWorkers] = useState([])
  const [agentProfileForm, setAgentProfileForm] = useState({ area: '', organizationName: '', address: '' })
  const emptyWorkerForm = { displayName: '', contactPhone: '', category: '', professions: [], skills: [], expectedWage: '0', workingAreas: [], address: '', experienceYears: '0', availability: 'AVAILABLE', bio: '', consent: false }
  const [newWorkerForm, setNewWorkerForm] = useState(emptyWorkerForm)
  const [addingWorker, setAddingWorker] = useState(false)
  const [workerCoordinates, setWorkerCoordinates] = useState(null)
  const [gpsBusy, setGpsBusy] = useState(false)
  const [gpsSharing, setGpsSharing] = useState(false)
  const gpsWatchId = useRef(null)
  const gpsLastSentAt = useRef(0)

  const role = user?.role
  const isAdmin = role === 'ADMIN'
  const isWorker = role === 'WORKER'
  const isAgent = role === 'AGENT'

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (isAdmin) {
        const [statsResult, usersResult, workersResult, agentsResult, bookingsResult, reviewsResult] = await Promise.all([
          api.admin.stats(), api.admin.users({ page: 1, limit: 12 }), api.admin.workers(),
          api.admin.agents(), api.admin.bookings(), api.admin.pendingReviews(),
        ])
        setStats(statsResult.stats || {})
        setUsers(usersResult.users || [])
        setWorkers(workersResult.workers || [])
        setAgents(agentsResult.agents || [])
        setBookings(bookingsResult.bookings || [])
        setReviews(reviewsResult.reviews || [])
      } else {
        const result = await api.bookings.mine()
        setBookings(result.bookings || [])
        if (isAgent) {
          let profile = null
          try {
            const profileResult = await api.agent.profile()
            profile = profileResult.agent || null
          } catch (profileError) {
            if (profileError.message !== 'Agent profile not found') throw profileError
          }
          setAgentProfile(profile)
          if (profile?.isApproved && profile?.isActive) {
            const workersResult = await api.agent.workers()
            setAgentWorkers(workersResult.workers || [])
          } else {
            setAgentWorkers([])
          }
        }
        if (isWorker) {
          const profileResult = await api.workers.profile()
          setWorkerProfile(profileResult.worker || {})
        }
      }
    } catch (err) {
      setError(err.message || c.loadFailed)
    } finally {
      setLoading(false)
    }
  }, [isAdmin, isWorker, isAgent])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!isWorker || !workerProfile) return
    setProfileForm({
      name: user?.name || '', email: user?.email || '', phone: user?.phone || '',
      category: normalizeProfession(workerProfile.category) || '',
      professions: canonicalList(workerProfile.professions?.length ? workerProfile.professions : [workerProfile.profession], normalizeProfession),
      skills: canonicalList(workerProfile.skills, normalizeSkill), expectedWage: String(workerProfile.expectedWage ?? 0),
      workingAreas: canonicalList(workerProfile.workingAreas, canonicalAreaName), address: workerProfile.address || '', availability: workerProfile.availability || 'AVAILABLE',
      bio: workerProfile.bio || '', experienceYears: String(workerProfile.experienceYears ?? 0),
      profileImage: workerProfile.profileImage || '',
    })
    setWorkerCoordinates(workerProfile.locationPoint?.coordinates?.length === 2 ? { longitude: workerProfile.locationPoint.coordinates[0], latitude: workerProfile.locationPoint.coordinates[1] } : null)
    setGpsSharing(Boolean(workerProfile.locationSharingEnabled))
  }, [isWorker, workerProfile, user?.name, user?.email, user?.phone])

  const changeProfileField = (field, value) => setProfileForm(previous => ({ ...previous, [field]: value }))

  const saveWorkerProfile = async (event) => {
    event.preventDefault()
    if (!isValidBdPhone(profileForm.phone)) { setError(c.invalidPhone); return }
    if (!profileForm.category) { setError(c.chooseWorkType); return }
    if (!profileForm.professions.length) { setError(c.chooseProfession); return }
    if (!profileForm.workingAreas.length) { setError(c.chooseArea); return }
    setProfileSaving(true)
    setError('')
    setNotice('')
    try {
      await updateProfile({ name: profileForm.name, email: profileForm.email, phone: profileForm.phone })
      const result = await api.workers.updateProfile({
        category: profileForm.category, professions: profileForm.professions,
        skills: profileForm.skills,
        expectedWage: Number(profileForm.expectedWage || 0),
        workingAreas: profileForm.workingAreas,
        address: profileForm.address,
        locationPoint: workerCoordinates ? { type: 'Point', coordinates: [workerCoordinates.longitude, workerCoordinates.latitude] } : null,
        availability: profileForm.availability, bio: profileForm.bio,
        experienceYears: Number(profileForm.experienceYears || 0), profileImage: profileForm.profileImage,
      })
      setWorkerProfile(result.worker)
      setNotice(result.worker?.canonicalArea
        ? `${c.profileSavedMatched} ${areaName(result.worker.canonicalArea, language)}.`
        : c.profileSaved)
    } catch (err) {
      setError(err.message || c.profileSaveFailed)
    } finally {
      setProfileSaving(false)
    }
  }

  // Live GPS sharing: only while the worker keeps it enabled. Position
  // updates are saved to the database (throttled) so nearby customers see
  // the distance; turning it off clears the stored location.
  const stopGpsWatch = () => {
    if (gpsWatchId.current !== null) navigator.geolocation?.clearWatch(gpsWatchId.current)
    gpsWatchId.current = null
  }

  useEffect(() => stopGpsWatch, [])

  const captureWorkerLocation = () => {
    if (!navigator.geolocation) { setError(c.gpsUnsupported); return }
    setGpsBusy(true); setError(''); setNotice(c.gpsWaiting)
    stopGpsWatch()
    gpsWatchId.current = navigator.geolocation.watchPosition(async (position) => {
      const coords = { latitude: position.coords.latitude, longitude: position.coords.longitude }
      setWorkerCoordinates(coords)
      setGpsSharing(true)
      setGpsBusy(false)
      if (Date.now() - gpsLastSentAt.current < 20000) return
      gpsLastSentAt.current = Date.now()
      try {
        const result = await api.workers.updateProfile({
          locationPoint: { type: 'Point', coordinates: [coords.longitude, coords.latitude] },
          locationSharingEnabled: true,
        })
        setWorkerProfile(result.worker)
        setNotice(c.gpsOnNotice)
      } catch (err) {
        setError(err.message || c.gpsSaveFailed)
      }
    }, (gpsError) => {
      setGpsBusy(false)
      setGpsSharing(false)
      stopGpsWatch()
      setError(gpsError.code === 1 ? c.gpsDenied : c.gpsFailed)
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
  }

  const turnOffGpsSharing = async () => {
    stopGpsWatch()
    setWorkerCoordinates(null)
    setGpsSharing(false)
    try {
      const result = await api.workers.updateProfile({ locationPoint: null, locationSharingEnabled: false })
      setWorkerProfile(result.worker)
      setNotice(c.gpsOffNotice)
    } catch (err) {
      setError(err.message || c.gpsOffFailed)
    }
  }

  const handleProfileImage = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const image = await resizeProfileImage(file)
      changeProfileField('profileImage', image)
    } catch (err) { setError(err.message === 'CHOOSE_IMAGE' ? c.chooseImage : err.message === 'IMAGE_OPEN_FAILED' ? c.imageOpenFailed : err.message || c.imageFailed) }
    event.target.value = ''
  }

  const runAction = async (id, action, successMessage) => {
    setBusyId(id)
    setError('')
    setNotice('')
    try {
      await action()
      setNotice(successMessage)
      await load()
    } catch (err) {
      setError(err.message || c.actionFailed)
    } finally {
      setBusyId('')
    }
  }

  const submitCustomerReview = async (booking) => {
    const draft = reviewDrafts[booking._id] || { rating: 5, comment: '' }
    setBusyId(booking._id)
    setError('')
    setNotice('')
    try {
      await api.reviews.create({ bookingId: booking._id, rating: Number(draft.rating), comment: draft.comment })
      setReviewedBookingIds(previous => [...previous, booking._id])
      setNotice(c.reviewSubmitted)
    } catch (err) {
      setError(err.message || c.reviewFailed)
    } finally {
      setBusyId('')
    }
  }

  const updateBooking = (booking, status) => runAction(
    booking._id,
    () => api.bookings.updateStatus(booking._id, status),
    `${c.bookingUpdated} ${statusText(status)}`,
  )

  const changeAgentProfileField = (field, value) => setAgentProfileForm(previous => ({ ...previous, [field]: value }))
  const changeNewWorkerField = (field, value) => setNewWorkerForm(previous => ({ ...previous, [field]: value }))

  const submitAgentProfile = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    try {
      await api.agent.createProfile({
        area: agentProfileForm.area,
        organizationName: agentProfileForm.organizationName || undefined,
        address: agentProfileForm.address || undefined,
      })
      setNotice(c.agentProfileCreated)
      await load()
    } catch (err) {
      setError(err.message || c.actionFailed)
    }
  }

  const submitNewWorker = async (event) => {
    event.preventDefault()
    if (newWorkerForm.contactPhone && !isValidBdPhone(newWorkerForm.contactPhone)) { setError(c.invalidPhone); return }
    if (!newWorkerForm.category) { setError(c.chooseWorkType); return }
    if (!newWorkerForm.professions.length) { setError(c.chooseProfession); return }
    if (!newWorkerForm.workingAreas.length) { setError(c.chooseArea); return }
    setAddingWorker(true)
    setError('')
    setNotice('')
    try {
      await api.agent.createWorker({
        displayName: newWorkerForm.displayName,
        contactPhone: newWorkerForm.contactPhone || undefined,
        category: newWorkerForm.category,
        professions: newWorkerForm.professions,
        skills: newWorkerForm.skills,
        expectedWage: Number(newWorkerForm.expectedWage || 0),
        workingAreas: newWorkerForm.workingAreas,
        address: newWorkerForm.address,
        experienceYears: Number(newWorkerForm.experienceYears || 0),
        availability: newWorkerForm.availability,
        bio: newWorkerForm.bio,
        consent: newWorkerForm.consent,
      })
      setNewWorkerForm(emptyWorkerForm)
      setNotice(c.workerAdded)
      await load()
    } catch (err) {
      setError(err.message || c.workerAddFailed)
    } finally {
      setAddingWorker(false)
    }
  }

  const customerCount = bookings.filter(item => item.status === 'COMPLETED').length
  const pendingCount = bookings.filter(item => item.status === 'PENDING').length
  const title = isAdmin ? c.adminTitle : isWorker ? c.workerTitle : isAgent ? c.agentTitle : c.customerTitle

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#f7f9f8]">
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-5 sm:py-7 lg:px-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[2px] text-[#07865e]">{c.platform}</p>
            <h1 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl md:text-3xl">{title}{!isAdmin && unreadMessages > 0 && <span className="ml-3 align-middle rounded-full bg-[#07865e] px-2.5 py-1 text-xs font-bold text-white">{formatNumber(unreadMessages, language)}</span>}</h1>
            <p className="mt-1 text-sm text-slate-500">{c.welcome}, {user?.name || c.user}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={load} disabled={loading} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-50 sm:px-4">{c.refresh}</button>
            <button onClick={onClose} className="rounded-xl bg-[#07865e] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#066c4d] sm:px-5">{c.backHome}</button>
          </div>
        </header>

        {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{translateError(error, language)}</div>}
        {notice && <div role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}
        {loading ? <div className="rounded-2xl border border-slate-200 bg-white py-16 text-center text-sm text-slate-500">{c.loading}</div> : <>
          {isAdmin ? <>
            <div className="mb-7 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
              <Metric label={c.totalUsers} value={formatNumber(stats?.users ?? 0, language)} />
              <Metric label={c.workers} value={formatNumber(stats?.workers ?? 0, language)} />
              <Metric label={c.bookings} value={formatNumber(stats?.bookings ?? 0, language)} />
              <Metric label={c.pendingReviews} value={formatNumber(stats?.pendingReviews ?? 0, language)} />
              <Metric label={c.pendingAgents} value={formatNumber(stats?.pendingAgents ?? 0, language)} />
            </div>

            <div className="mb-7 grid gap-6 xl:grid-cols-3">
              <Panel title={c.usersByRole}>
                <div className="space-y-3">
                  {[[c.customers, stats?.usersByRole?.customers], [c.workers, stats?.usersByRole?.workers], [c.agents, stats?.usersByRole?.agents]].map(([label, value]) => <div key={label} className="flex items-center justify-between border-b border-slate-100 pb-3"><p className="text-sm font-semibold text-slate-600">{label}</p><p className="font-extrabold text-[#07865e]">{formatNumber(value ?? 0, language)}</p></div>)}
                </div>
              </Panel>
              <Panel title={c.workersByType}>
                <div className="space-y-3">
                  {[[c.directWorkers, stats?.workersByType?.direct], [c.agentManagedWorkers, stats?.workersByType?.agentManaged], [c.offlineWorkers, stats?.workersByType?.offline]].map(([label, value]) => <div key={label} className="flex items-center justify-between border-b border-slate-100 pb-3"><p className="text-sm font-semibold text-slate-600">{label}</p><p className="font-extrabold text-[#07865e]">{formatNumber(value ?? 0, language)}</p></div>)}
                </div>
              </Panel>
              <Panel title={c.bookingsByStatus}>
                <div className="space-y-3">
                  {Object.keys(statusKeys).map(status => <div key={status} className="flex items-center justify-between border-b border-slate-100 pb-3"><p className="text-sm font-semibold text-slate-600">{statusText(status)}</p><p className="font-extrabold text-[#07865e]">{formatNumber(stats?.bookingsByStatus?.[status] ?? 0, language)}</p></div>)}
                </div>
              </Panel>
            </div>

            <div className="grid gap-6 xl:grid-cols-2">
              <Panel title={c.userManagement}>
                <div className="space-y-3">
                  {users.map(item => <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div><p className="font-bold text-slate-800">{item.name}</p><p className="break-all text-xs text-slate-500">{item.email || item.phone} · {roleName(item.role, language)}</p></div>
                    <button disabled={busyId === item._id || item.role === 'ADMIN'} onClick={() => runAction(item._id, () => api.admin.updateUserStatus(item._id, { isActive: !item.isActive }), item.isActive ? c.userDeactivated : c.userActivated)} className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${item.isActive ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.isActive ? c.deactivate : c.activate}</button>
                  </div>)}
                  {!users.length && <p className="text-sm text-slate-500">{c.noUsers}</p>}
                </div>
              </Panel>

              <Panel title={c.workerVerification}>
                <div className="space-y-3">
                  {workers.map(item => <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <p className="font-bold text-slate-800">{item.user?.name || item.displayName || c.worker} · {professionName(item.profession, language)}</p>
                      <p className="text-xs text-slate-500">{item.user?.phone || item.contactPhone || c.offlineWorkerLabel} · {professionName(item.category, language)}{item.agent ? <> · {c.agentManagedLabel}{item.agent.user?.name ? <> ({item.agent.user.name})</> : null}</> : null} · {item.isActive ? c.activeState : c.inactiveState}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button disabled={busyId === item._id} onClick={() => runAction(item._id, () => api.admin.updateWorkerVerification(item._id, !item.isVerified), item.isVerified ? c.workerUnverified : c.workerVerified)} className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${item.isVerified ? 'bg-slate-100 text-slate-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.isVerified ? c.verified : c.verify}</button>
                      <button disabled={busyId === item._id} onClick={() => runAction(item._id, () => api.admin.updateWorkerStatus(item._id, !item.isActive), item.isActive ? c.workerDeactivated : c.workerActivated)} className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${item.isActive ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.isActive ? c.deactivate : c.reactivate}</button>
                    </div>
                  </div>)}
                  {!workers.length && <p className="text-sm text-slate-500">{c.noWorkers}</p>}
                </div>
              </Panel>

              <Panel title={c.agentApproval}>
                <div className="space-y-3">
                  {agents.map(item => <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div><p className="font-bold text-slate-800">{item.user?.name || c.agent}{item.organizationName ? <> · {item.organizationName}</> : null}</p><p className="text-xs text-slate-500">{item.user?.phone || ''} · {c.agentArea}: {areaName(item.area, language)} · {c.managedWorkersCount}: {formatNumber(item.workerCount ?? 0, language)}</p></div>
                    <button disabled={busyId === item._id} onClick={() => runAction(item._id, () => api.admin.approveAgent(item._id, !item.isApproved), item.isApproved ? c.agentApprovalRemoved : c.agentApproved)} className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${item.isApproved ? 'bg-slate-100 text-slate-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.isApproved ? c.approved : c.approve}</button>
                  </div>)}
                  {!agents.length && <p className="text-sm text-slate-500">{c.noAgents}</p>}
                </div>
              </Panel>

              <Panel title={c.reviewModeration}>
                <div className="space-y-4">
                  {reviews.map(review => <div key={review._id} className="border-b border-slate-100 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold text-slate-800">{review.customer?.name || c.customer} · <span className="text-amber-500">{'★'.repeat(review.rating)}</span></p><span className="text-xs text-slate-500">{professionName(review.worker?.profession, language) || c.worker}</span></div>
                    <p className="mt-2 text-sm text-slate-600">{review.comment || c.noComment}</p>
                    <div className="mt-3 flex gap-2">
                      <button disabled={busyId === review._id} onClick={() => runAction(review._id, () => api.admin.moderateReview(review._id, 'APPROVED'), c.reviewApproved)} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{c.approve}</button>
                      <button disabled={busyId === review._id} onClick={() => runAction(review._id, () => api.admin.moderateReview(review._id, 'REJECTED'), c.reviewRejected)} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">{c.reject}</button>
                    </div>
                  </div>)}
                  {!reviews.length && <p className="text-sm text-slate-500">{c.noPendingReviews}</p>}
                </div>
              </Panel>
            </div>

            <div className="mt-6">
              <Panel title={c.allBookings}>
                <div className="space-y-3">
                  {bookings.slice(0, 20).map(booking => <div key={booking._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div><p className="font-bold text-slate-800">{booking.customer?.name || c.customer} → {booking.worker?.user?.name || booking.worker?.displayName || professionName(booking.worker?.profession, language) || c.worker}</p><p className="text-xs text-slate-500">{professionName(booking.worker?.profession, language) || ''} · {booking.hiringMethod === 'AGENT_ASSISTED' ? c.agentAssisted : c.directHiring}{booking.hiringMethod === 'AGENT_ASSISTED' && booking.agent?.user?.name ? <> · {c.throughAgent}: {booking.agent.user.name}</> : null} · {dateText(booking.createdAt)}</p></div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{statusText(booking.status)}</span>
                  </div>)}
                  {!bookings.length && <p className="text-sm text-slate-500">{c.noBookingsFound}</p>}
                </div>
              </Panel>
            </div>
          </> : <>
            <div className="mb-7 grid grid-cols-3 gap-3 sm:gap-4">
              <Metric label={c.totalBookings} value={formatNumber(bookings.length, language)} />
              <Metric label={c.pendingRequests} value={formatNumber(pendingCount, language)} />
              <Metric label={c.completedJobs} value={formatNumber(customerCount, language)} />
            </div>
            {isAgent && <>
              <div className="mb-7">
                <Panel title={c.agentProfileTitle} action={agentProfile ? <span className={`rounded-full px-3 py-1 text-xs font-bold ${agentProfile.isApproved && agentProfile.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{agentProfile.isApproved ? c.approved : c.pendingRequests}</span> : undefined}>
                  {!agentProfile ? (
                    <form onSubmit={submitAgentProfile} className="grid gap-4 md:grid-cols-2">
                      <OptionSelect label={c.agentArea} options={areaOptions} value={agentProfileForm.area} onChange={(value) => changeAgentProfileField('area', value)} language={language} placeholder={c.selectOption} required />
                      <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.organizationName}</span><input maxLength="120" value={agentProfileForm.organizationName} onChange={event => changeAgentProfileField('organizationName', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                      <label className="block md:col-span-2"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.agentAddress}</span><input maxLength="300" value={agentProfileForm.address} onChange={event => changeAgentProfileField('address', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                      <div className="md:col-span-2"><button type="submit" className="w-full rounded-xl bg-[#07865e] px-5 py-3 text-sm font-bold text-white hover:bg-[#066c4d] sm:w-auto">{c.createAgentProfile}</button></div>
                    </form>
                  ) : (
                    <div>
                      <p className="text-sm text-slate-600">{c.agentArea}: <span className="font-bold text-slate-800">{areaName(agentProfile.area, language)}</span>{agentProfile.organizationName ? <> · {agentProfile.organizationName}</> : null} · {c.managedWorkersCount}: <span className="font-bold text-slate-800">{formatNumber(agentWorkers.length, language)}</span></p>
                      <p className={`mt-3 rounded-xl px-4 py-3 text-sm font-semibold ${agentProfile.isApproved && agentProfile.isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{!agentProfile.isActive ? c.agentInactiveNote : agentProfile.isApproved ? c.agentApprovedNote : c.agentPendingApproval}</p>
                    </div>
                  )}
                </Panel>
              </div>
              {agentProfile?.isApproved && agentProfile?.isActive && <>
                <div className="mb-7">
                  <Panel title={c.addWorkerTitle}>
                    <p className="mb-5 text-sm text-slate-500">{c.addWorkerHelp}</p>
                    <form onSubmit={submitNewWorker} className="space-y-6">
                      <div className="grid gap-4 md:grid-cols-2">
                        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.workerName}</span><input required maxLength="100" value={newWorkerForm.displayName} onChange={event => changeNewWorkerField('displayName', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                        <PhoneField label={c.contactPhone} value={newWorkerForm.contactPhone} onChange={(value) => changeNewWorkerField('contactPhone', value)} help={c.phoneHelp} />
                        <OptionSelect label={c.category} options={professionOptions} value={newWorkerForm.category} onChange={(value) => changeNewWorkerField('category', value)} language={language} placeholder={c.selectOption} required />
                        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.expectedWage}</span><input required type="number" min="0" value={newWorkerForm.expectedWage} onChange={event => changeNewWorkerField('expectedWage', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                        <ChipMultiSelect label={c.profession} options={professionOptions} value={newWorkerForm.professions} onChange={(value) => changeNewWorkerField('professions', value)} language={language} help={c.chooseMultiple} />
                        <ChipMultiSelect label={c.skills} options={skillOptions} value={newWorkerForm.skills} onChange={(value) => changeNewWorkerField('skills', value)} language={language} help={c.chooseMultiple} />
                        <ChipMultiSelect label={c.workingAreas} options={areaOptions} value={newWorkerForm.workingAreas} onChange={(value) => changeNewWorkerField('workingAreas', value)} language={language} help={c.chooseMultiple} />
                        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.experience}</span><input type="number" min="0" max="60" value={newWorkerForm.experienceYears} onChange={event => changeNewWorkerField('experienceYears', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                        <label className="block md:col-span-2"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.workerAddress}</span>
                          <input value={newWorkerForm.address} onChange={event => changeNewWorkerField('address', event.target.value)} placeholder={c.addressPlaceholder} maxLength="300" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
                          <span className="mt-1 block text-xs text-slate-400">{c.addressHelp}</span>
                        </label>
                        <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.availability}</span><select value={newWorkerForm.availability} onChange={event => changeNewWorkerField('availability', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="AVAILABLE">{t('available')}</option><option value="BUSY">{t('busy')}</option><option value="UNAVAILABLE">{t('unavailable')}</option></select></label>
                      </div>
                      <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.workerAbout}</span><textarea rows="3" maxLength="600" value={newWorkerForm.bio} onChange={event => changeNewWorkerField('bio', event.target.value)} placeholder={c.workerAboutPlaceholder} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                      <label className="flex items-start gap-3 text-sm font-semibold text-slate-700">
                        <input required type="checkbox" checked={newWorkerForm.consent} onChange={event => changeNewWorkerField('consent', event.target.checked)} className="mt-1 h-4 w-4 accent-emerald-600" />
                        <span>{c.consentLabel}</span>
                      </label>
                      <div className="flex justify-end border-t border-slate-100 pt-4">
                        <button type="submit" disabled={addingWorker} className="w-full rounded-xl bg-[#07865e] px-5 py-3 text-sm font-bold text-white hover:bg-[#066c4d] disabled:opacity-50 sm:w-auto">{addingWorker ? c.addingWorker : c.addWorker}</button>
                      </div>
                    </form>
                  </Panel>
                </div>
                <div className="mb-7">
                  <Panel title={c.myWorkersTitle}>
                    <div className="space-y-3">
                      {agentWorkers.map(item => <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <div>
                          <p className="font-bold text-slate-800">{item.displayName || item.user?.name || c.worker} · {professionName(item.profession, language)}</p>
                          <p className="text-xs text-slate-500">{item.contactPhone || item.user?.phone || c.offlineWorkerLabel} · {areaName(item.canonicalArea || item.workingAreas?.[0] || '', language)} · {c.dailyWage}: {formatNumber(item.expectedWage ?? 0, language)} {c.takaSuffix} · {item.isActive ? c.activeState : c.inactiveState}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select aria-label={c.availability} disabled={busyId === item._id} value={item.availability} onChange={event => runAction(item._id, () => api.agent.updateWorker(item._id, { availability: event.target.value }), c.availabilityUpdated)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-50">
                            <option value="AVAILABLE">{t('available')}</option><option value="BUSY">{t('busy')}</option><option value="UNAVAILABLE">{t('unavailable')}</option>
                          </select>
                          <button disabled={busyId === item._id} onClick={() => runAction(item._id, () => api.agent.updateWorker(item._id, { isActive: !item.isActive }), item.isActive ? c.workerDeactivated : c.workerActivated)} className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${item.isActive ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.isActive ? c.deactivate : c.reactivate}</button>
                        </div>
                      </div>)}
                      {!agentWorkers.length && <p className="text-sm text-slate-500">{c.noManagedWorkers}</p>}
                    </div>
                  </Panel>
                </div>
              </>}
            </>}
            {isWorker && <div className="mb-7">
              <Panel title={c.profileTitle} action={<span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">{c.visibleToCustomers}</span>}>
                <form onSubmit={saveWorkerProfile} className="space-y-6">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    {profileForm.profileImage ? <img src={profileForm.profileImage} alt={c.profilePreview} className="h-24 w-24 rounded-2xl border border-slate-200 object-cover" /> : <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-emerald-50 text-3xl font-extrabold text-[#07865e]">{profileForm.name?.trim().charAt(0) || 'শ'}</div>}
                    <div className="flex-1">
                      <p className="font-bold text-slate-900">{c.profilePhoto}</p>
                      <p className="mt-1 text-sm text-slate-500">{c.profilePhotoHelp}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <label className="cursor-pointer rounded-lg bg-[#07865e] px-4 py-2 text-xs font-bold text-white hover:bg-[#066c4d]">{c.uploadPhoto}<input type="file" accept="image/*" onChange={handleProfileImage} className="sr-only" /></label>
                        {profileForm.profileImage && <button type="button" onClick={() => changeProfileField('profileImage', '')} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600">{c.removePhoto}</button>}
                      </div>
                    </div>
                  </div>
                  <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-800">{c.gpsTitle}</p>
                        <p className="mt-1 text-xs text-slate-500">{gpsSharing || workerCoordinates ? c.gpsOnHelp : c.gpsOffHelp}</p>
                      </div>
                      <button type="button" onClick={captureWorkerLocation} disabled={gpsBusy} className="w-full rounded-lg bg-[#07865e] px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50 sm:w-auto sm:py-2">{gpsBusy ? c.gpsDetecting : gpsSharing ? c.gpsUpdate : c.gpsTurnOn}</button>
                    </div>
                    {(gpsSharing || workerCoordinates) && <button type="button" onClick={turnOffGpsSharing} className="mt-2 text-xs font-semibold text-red-600">{c.gpsTurnOff}</button>}
                    {workerProfile?.locationUpdatedAt && <p className="mt-1 text-xs text-slate-400">{c.gpsLastUpdate}: {dateTimeText(workerProfile.locationUpdatedAt)}</p>}
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.fullName}</span><input required value={profileForm.name} onChange={event => changeProfileField('name', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                    <PhoneField label={c.phone} value={profileForm.phone} onChange={(value) => changeProfileField('phone', value)} help={c.phoneHelp} required />
                    <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.email}</span><input type="email" value={profileForm.email} onChange={event => changeProfileField('email', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                    <OptionSelect label={c.category} options={professionOptions} value={profileForm.category} onChange={(value) => changeProfileField('category', value)} language={language} placeholder={c.selectOption} required />
                    <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.expectedWage}</span><input required type="number" min="0" value={profileForm.expectedWage} onChange={event => changeProfileField('expectedWage', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                    <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.experience}</span><input type="number" min="0" max="60" value={profileForm.experienceYears} onChange={event => changeProfileField('experienceYears', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                    <ChipMultiSelect label={c.profession} options={professionOptions} value={profileForm.professions} onChange={(value) => changeProfileField('professions', value)} language={language} help={c.chooseMultiple} />
                    <ChipMultiSelect label={c.skills} options={skillOptions} value={profileForm.skills} onChange={(value) => changeProfileField('skills', value)} language={language} help={c.chooseMultiple} />
                    <ChipMultiSelect label={c.workingAreas} options={areaOptions} value={profileForm.workingAreas} onChange={(value) => changeProfileField('workingAreas', value)} language={language} help={c.chooseMultiple} />
                    <label className="block md:col-span-2"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.address}</span>
                      <input value={profileForm.address} onChange={event => changeProfileField('address', event.target.value)} placeholder={c.addressPlaceholder} maxLength="300" className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" />
                      <span className="mt-1 block text-xs text-slate-400">{c.addressHelp}</span>
                    </label>
                    <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.availability}</span><select value={profileForm.availability} onChange={event => changeProfileField('availability', event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"><option value="AVAILABLE">{t('available')}</option><option value="BUSY">{t('busy')}</option><option value="UNAVAILABLE">{t('unavailable')}</option></select></label>
                  </div>
                  <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">{c.aboutYou}</span><textarea rows="3" maxLength="600" value={profileForm.bio} onChange={event => changeProfileField('bio', event.target.value)} placeholder={c.aboutPlaceholder} className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500" /></label>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <p className="text-xs text-slate-500">{c.privacyNote}</p>
                    <button type="submit" disabled={profileSaving} className="w-full rounded-xl bg-[#07865e] px-5 py-3 text-sm font-bold text-white hover:bg-[#066c4d] disabled:opacity-50 sm:w-auto">{profileSaving ? c.saving : c.saveProfile}</button>
                  </div>
                </form>
              </Panel>
            </div>}
            <div className="mb-7">
              <ChatPanel user={user} onUnreadChange={setUnreadMessages} />
            </div>
            <Panel title={isWorker ? c.jobRequests : isAgent ? c.managedRequests : c.myBookings}>
              <div className="space-y-4">
                {bookings.map(booking => {
                  const canRespond = isWorker && ['PENDING', 'WORKER_CONTACTED'].includes(booking.status)
                  const canProgress = isWorker && ['ACCEPTED', 'IN_PROGRESS'].includes(booking.status)
                  const canRelay = isAgent && booking.status === 'PENDING'
                  const canAgentRespond = isAgent && ['PENDING', 'WORKER_CONTACTED'].includes(booking.status)
                  const canAgentProgress = isAgent && ['ACCEPTED', 'IN_PROGRESS'].includes(booking.status)
                  const canCancel = role === 'CUSTOMER' && ['PENDING', 'WORKER_CONTACTED', 'ACCEPTED'].includes(booking.status)
                  return <article key={booking._id} className="rounded-xl border border-slate-200 p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><p className="font-bold text-slate-900">{isWorker ? booking.customer?.name || c.customer : booking.worker?.user?.name || booking.worker?.displayName || professionName(booking.worker?.profession, language) || c.worker}</p><p className="mt-1 text-sm text-slate-500">{professionName(booking.worker?.profession, language) || ''} · {booking.hiringMethod === 'AGENT_ASSISTED' ? c.agentAssisted : c.directHiring}</p><p className="mt-1 text-xs text-slate-400">{dateText(booking.createdAt)}</p></div>
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">{statusText(booking.status)}</span>
                    </div>
                    {booking.message && <p className="mt-3 text-sm text-slate-600">{booking.message}</p>}
                    {role === 'CUSTOMER' && booking.status === 'COMPLETED' && (reviewedBookingIds.includes(booking._id) ? (
                      <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">{c.reviewSubmittedNote}</p>
                    ) : (
                      <div className="mt-4 rounded-xl bg-slate-50 p-4">
                        <p className="mb-2 text-sm font-bold text-slate-800">{c.rateService}</p>
                        <div className="flex flex-wrap items-center gap-3">
                          <select aria-label={c.rating} value={reviewDrafts[booking._id]?.rating || 5} onChange={event => setReviewDrafts(previous => ({ ...previous, [booking._id]: { ...previous[booking._id], rating: Number(event.target.value) } }))} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                            {[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{formatNumber(value, language)} {value > 1 ? c.stars : c.star}</option>)}
                          </select>
                          <input aria-label={c.reviewComment} value={reviewDrafts[booking._id]?.comment || ''} onChange={event => setReviewDrafts(previous => ({ ...previous, [booking._id]: { ...previous[booking._id], comment: event.target.value } }))} placeholder={c.reviewPlaceholder} maxLength={1000} className="w-full min-w-0 flex-1 basis-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm sm:w-auto sm:min-w-[220px] sm:basis-auto sm:py-2" />
                          <button disabled={busyId === booking._id} onClick={() => submitCustomerReview(booking)} className="rounded-lg bg-[#07865e] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{c.submitReview}</button>
                        </div>
                      </div>
                    ))}
                    {(canRespond || canProgress || canRelay || canAgentRespond || canAgentProgress || canCancel) && <div className="mt-4 flex flex-wrap gap-2">
                      {canRespond && <><button disabled={busyId === booking._id} onClick={() => updateBooking(booking, 'ACCEPTED')} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{c.accept}</button><button disabled={busyId === booking._id} onClick={() => updateBooking(booking, 'REJECTED')} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">{c.reject}</button></>}
                      {canProgress && <button disabled={busyId === booking._id} onClick={() => updateBooking(booking, booking.status === 'ACCEPTED' ? 'IN_PROGRESS' : 'COMPLETED')} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{booking.status === 'ACCEPTED' ? c.startWork : c.markCompleted}</button>}
                      {canRelay && <button disabled={busyId === booking._id} onClick={() => updateBooking(booking, 'WORKER_CONTACTED')} className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800 disabled:opacity-50">{c.contactWorker}</button>}
                      {canAgentRespond && <><button disabled={busyId === booking._id} onClick={() => updateBooking(booking, 'ACCEPTED')} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{c.accept}</button><button disabled={busyId === booking._id} onClick={() => updateBooking(booking, 'REJECTED')} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">{c.reject}</button></>}
                      {canAgentProgress && <button disabled={busyId === booking._id} onClick={() => updateBooking(booking, booking.status === 'ACCEPTED' ? 'IN_PROGRESS' : 'COMPLETED')} className="rounded-lg bg-[#07865e] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{booking.status === 'ACCEPTED' ? c.startWork : c.markCompleted}</button>}
                      {canCancel && <button disabled={busyId === booking._id} onClick={() => updateBooking(booking, 'CANCELLED')} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">{c.cancelBooking}</button>}
                    </div>}
                  </article>
                })}
                {!bookings.length && <p className="py-8 text-center text-sm text-slate-500">{c.noBookingsYet}</p>}
              </div>
            </Panel>
          </>}
        </>}
      </div>
    </div>
  )
}
