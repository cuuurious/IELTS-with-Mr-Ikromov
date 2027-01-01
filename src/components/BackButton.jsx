/*
 * One Back button for every student screen (Jasur, 30 Dec 2026: "the Back button is too small and not noticeable").
 * Big (44px high), bold, with an arrow, and the same look everywhere.
 *   onDark: on a blue band (white button, dark text). Otherwise: on the page (dark blue button, white text).
 */
export default function BackButton({ onClick, children = 'Back', onDark = false, className = '', ...rest }) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...rest}
      className={`focus-ring inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-[14px] px-4 text-[15px] font-extrabold shadow-md transition hover:-translate-y-0.5 ${
        // #ffffff on purpose: dark mode turns every .bg-white into a dark panel, which hid the dark text (1 Jan 2027).
        onDark ? 'bg-[#ffffff] text-[#17213a] hover:bg-[#fff0c4]' : 'bg-[#2456b0] text-white hover:bg-[#1d3f8f]'
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      {children}
    </button>
  )
}
