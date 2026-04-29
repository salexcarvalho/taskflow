import { useId } from 'react'

export default function TaskFlowIcon({ size = 40, className }) {
  const gradId = useId()
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="40" height="40" rx="10" fill={`url(#${gradId})`} />
      <path d="M11 14h11M11 20h17M11 26h8" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="28.5" cy="26" r="4.5" fill="white" fillOpacity="0.92" />
      <path d="M26.8 26l1.2 1.6 2.4-2.8" stroke="#0c5d59" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0b4f4b" />
          <stop offset="100%" stopColor="#0f837c" />
        </linearGradient>
      </defs>
    </svg>
  )
}
