import { Link } from 'react-router-dom'

/*
 * AUTH SHELL — one frame for Sign in, Create account, Forgot
 * password and Reset password (redesign approved 2026-11-01).
 *
 * Left: the lapis-to-turquoise band with Mr Ikromov's photo, three
 * facts about him and six tiles that show, as small drawings, what a
 * student gets on the site. Right: a soft blue panel with arch shapes
 * and the form card. Colours come from the tokens in index.css so
 * the frame follows light and dark mode.
 */

export const authInputClass =
  'focus-ring mt-1.5 h-12 w-full rounded-[14px] border border-line bg-[color-mix(in_srgb,var(--color-brass)_4%,var(--color-panel))] px-4 text-[15px] text-paper placeholder:text-mist outline-none transition focus:border-brass focus:ring-4 focus:ring-brass/15'

export const authPrimaryButtonClass =
  'focus-ring auth-cta inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] px-5 text-[16px] font-extrabold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60'

export function AuthField({ label, hint, children }) {
  return (
    <label className="block">
      <span className="text-sm font-extrabold text-paper">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs font-semibold text-mist">{hint}</span>}
    </label>
  )
}

export function AuthNotice({ tone = 'error', children }) {
  const styles =
    tone === 'success'
      ? 'bg-reading-tint text-reading'
      : 'bg-urgent-tint text-urgent'
  return (
    <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-[14px] px-4 py-3 text-sm font-semibold leading-relaxed ${styles}`}>
      {children}
    </p>
  )
}

function InstagramIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.2 6.8h.01" />
    </svg>
  )
}

function TelegramIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 4 3 11l6 2.5L19 7l-7.5 8L18 20z" />
    </svg>
  )
}

/* ---- what a student gets: one list, Telegram-settings style (30 Dec 2026) ---- */

const ico = (d) => (
  <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)

const PERKS = [
  { tile: '#2456b0', icon: ico(<><path d="M9 3h6l1 3H8z" /><rect x="5" y="5" width="14" height="16" rx="2" /><path d="m9 13 2 2 4-4" /></>), title: 'All homework in one place', text: 'See what is due and hand it in from your phone.' },
  { tile: '#1f4e8c', icon: ico(<><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></>), title: 'Mocks like the real test', text: 'The real computer-test screen, timer and all.' },
  { tile: '#b8641a', icon: ico(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>), title: 'Feedback from examiners', text: 'Writing and Speaking marked, then approved by Mr Ikromov.' },
  { tile: '#13807c', icon: ico(<><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" /></>), title: 'Practice Bank', text: 'Over a thousand Reading, Listening and Writing pages.' },
  { tile: '#d9921f', icon: ico(<><circle cx="12" cy="12" r="9" /><path d="M7.6 9.3l2.3 2.1L12 7.6l2.1 3.8 2.3-2.1-.9 5.9h-7z" /></>), title: 'IkroCoins for hard work', text: 'Homework on time earns IkroCoins for mocks and prizes.' },
  { tile: '#6a3f99', icon: ico(<><rect x="2" y="5" width="15" height="14" rx="2" /><path d="m17 10 5-3v10l-5-3z" /></>), title: 'Video lessons', text: 'Reading marathons and lessons to watch again.' },
]

const FACTS = [
  { value: '10,000+', label: 'students taught' },
  { value: '10 years', label: 'teaching IELTS' },
  { value: 'Band 9', label: 'in Reading, 3 times' },
]

export default function AuthShell({ title, subtitle, cardTitle, cardSubtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-ink text-paper lg:h-[100dvh] lg:overflow-hidden">
      <div className="mx-auto grid min-h-screen max-w-[1440px] grid-cols-1 gap-4 p-3 sm:gap-5 sm:p-5 lg:h-full lg:min-h-0 lg:grid-cols-[1.15fr_1fr]">
        {/* LEFT — the school */}
        <section className="registan-band auth-scroll order-2 flex flex-col gap-5 rounded-[28px] px-5 py-7 sm:px-8 sm:py-7 lg:order-1 lg:min-h-0 lg:overflow-y-auto [@media(min-width:1024px)_and_(max-height:940px)]:gap-3.5 [@media(min-width:1024px)_and_(max-height:940px)]:py-5">
          <Link to="/login" className="focus-ring flex w-fit items-center gap-3 rounded-xl text-onband">
            <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-[#ffffff] font-brand text-[15px] font-bold text-[#2456b0]">MI</span>
            <span className="flex flex-col leading-tight">
              <span className="text-[17px] font-extrabold">IELTS with Mr Ikromov</span>
              <span className="text-[13px] text-onband-dim">Mr Jasur Ikromov’s IELTS school</span>
            </span>
          </Link>

          <div className="grid items-end gap-6 sm:grid-cols-[130px_minmax(0,1fr)] [@media(min-width:1024px)_and_(max-height:820px)]:sm:grid-cols-[98px_minmax(0,1fr)]">
            <div className="relative hidden h-[160px] w-[130px] sm:block [@media(min-width:1024px)_and_(max-height:820px)]:h-[120px] [@media(min-width:1024px)_and_(max-height:820px)]:w-[98px]">
              <div className="absolute inset-[14px_-14px_-8px_14px] rounded-[999px_999px_22px_22px] bg-white/15" aria-hidden="true" />
              <div className="absolute inset-0 overflow-hidden rounded-[999px_999px_22px_22px] border-[5px] border-white bg-listening-tint">
                <img src="/mrikromov.jpg" alt="Mr Jasur Ikromov" className="h-full w-full object-cover" />
              </div>
            </div>
            <div className="flex flex-col gap-2.5 pb-1">
              <h1 className="font-brand text-[26px] font-semibold leading-[1.15] sm:text-[29px]">{title}</h1>
              {subtitle && <p className="text-base leading-relaxed text-onband-dim">{subtitle}</p>}
            </div>
          </div>

          {/* The three facts as one strip, not three boxes. */}
          <div className="flex items-stretch overflow-hidden rounded-[18px] bg-white/12 ring-1 ring-white/15">
            {FACTS.map((f, i) => (
              <div key={f.label} className={`flex-1 px-3 py-3 sm:px-4 ${i > 0 ? 'border-l border-white/15' : ''}`}>
                <div className="whitespace-nowrap font-brand text-[16px] font-semibold sm:text-[21px]">{f.value}</div>
                <div className="text-[12px] font-semibold text-onband-dim sm:text-[13px]">{f.label}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2.5">
            <h2 className="text-[15px] font-bold text-onband">Everything you need to reach your band</h2>
            <ul className="grid gap-x-2 overflow-hidden rounded-[22px] bg-panel p-2 text-paper sm:grid-cols-2">
              {PERKS.map((p) => (
                <li key={p.title} className="flex items-center gap-3 rounded-[16px] px-2.5 py-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-white shadow-sm" style={{ background: p.tile }}>{p.icon}</span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold leading-tight">{p.title}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-mist">{p.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-auto flex items-center gap-2.5">
            <span className="text-sm font-bold text-onband-dim">Follow Mr Ikromov</span>
            <a
              href="https://www.instagram.com/ustoz_jasur/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Mr Ikromov on Instagram"
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/15 text-white hover:bg-white/25"
            >
              <InstagramIcon />
            </a>
            <a
              href="https://t.me/TeamMrIkromov"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Mr Ikromov on Telegram"
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/15 text-white hover:bg-white/25"
            >
              <TelegramIcon />
            </a>
          </div>
        </section>

        {/* RIGHT — the form */}
        <section className="auth-side auth-scroll relative order-1 flex flex-col items-center gap-4 overflow-hidden rounded-[28px] px-3 py-8 sm:px-5 lg:order-2 lg:min-h-0 lg:overflow-y-auto lg:py-6">
          <div className="auth-arch-a pointer-events-none absolute -bottom-10 -left-16 h-[340px] w-[260px] rounded-[999px_999px_0_0]" aria-hidden="true" />
          <div className="auth-arch-b pointer-events-none absolute -right-12 -top-8 h-[300px] w-[220px] rounded-[0_0_999px_999px]" aria-hidden="true" />
          <div className="pointer-events-none absolute bottom-12 right-14 h-[120px] w-[90px] rounded-[999px_999px_0_0] border-[3px] border-b-0 border-saffron/60" aria-hidden="true" />

          <div className="relative my-auto w-full max-w-[460px] shrink-0 overflow-hidden rounded-[22px] bg-panel shadow-[0_18px_40px_rgba(36,86,176,0.14)]">
            <div className="h-1.5 bg-[linear-gradient(90deg,#2456b0,#1a9bb5)]" aria-hidden="true" />
            {(cardTitle || cardSubtitle) && (
              <div className="flex items-center gap-3.5 px-6 pb-1.5 pt-7 sm:px-8">
                <img src="/mrikromov.jpg" alt="" className="h-12 w-12 shrink-0 rounded-[14px] object-cover" />
                <div>
                  {cardTitle && <h2 className="font-brand text-[22px] font-semibold leading-tight sm:text-[24px]">{cardTitle}</h2>}
                  {cardSubtitle && <p className="mt-1 text-sm leading-relaxed text-mist">{cardSubtitle}</p>}
                </div>
              </div>
            )}
            <div className="px-6 pb-7 pt-4 sm:px-8">{children}</div>
            {footer && (
              <div className="bg-[color-mix(in_srgb,var(--color-brass)_6%,var(--color-panel))] px-6 py-4 text-center text-sm text-paper-dim sm:px-8">
                {footer}
              </div>
            )}
          </div>

        </section>
      </div>
    </div>
  )
}
