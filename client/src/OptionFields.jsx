import { localPhoneInput } from './phone'

// Phone input with a fixed +880 prefix: only the 11-digit local
// Bangladesh number (01XXXXXXXXX) can be entered.
export const PhoneField = ({ label, value, onChange, required = false, help = '', className = '' }) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>
    <span className="flex overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-emerald-500">
      <span className="flex items-center border-r border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-600">+880</span>
      <input
        required={required}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        pattern="01[3-9][0-9]{8}"
        maxLength={11}
        placeholder="01XXXXXXXXX"
        value={localPhoneInput(value)}
        onChange={(event) => onChange(localPhoneInput(event.target.value))}
        className="min-w-0 w-full px-3 py-2.5 text-sm outline-none"
      />
    </span>
    {help && <span className="mt-1 block text-xs text-slate-400">{help}</span>}
  </label>
)

// Multiple choice from a fixed option list, shown as toggle chips in the
// existing pill style. Nothing outside the list can be entered.
export const ChipMultiSelect = ({ label, options, value, onChange, language, help = '' }) => {
  const toggle = (optionValue) => {
    onChange(value.includes(optionValue)
      ? value.filter((item) => item !== optionValue)
      : [...value, optionValue])
  }
  return (
    <div className="block md:col-span-2">
      <span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = value.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(option.value)}
              className={`rounded-full px-3.5 py-2.5 text-xs font-bold transition sm:py-2 ${selected ? 'bg-[#07865e] text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {language === 'bn' ? option.bn : option.en}
            </button>
          )
        })}
      </div>
      {help && <span className="mt-1 block text-xs text-slate-400">{help}</span>}
    </div>
  )
}

// Single choice from a fixed option list, same input styling as the forms.
export const OptionSelect = ({ label, options, value, onChange, language, placeholder, required = false }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-semibold text-slate-700">{label}</span>
    <select
      required={required}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
    >
      <option value="">{placeholder}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>{language === 'bn' ? option.bn : option.en}</option>
      ))}
    </select>
  </label>
)
