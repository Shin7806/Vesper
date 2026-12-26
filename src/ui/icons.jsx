// One set, one weight, drawn for this site
const I = ({ children, ...p }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
export const Mark = p => <svg viewBox="0 0 40 40" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true" {...p}><circle cx="20" cy="20" r="7.2" strokeWidth="2.2" /><path d="M13.6 33.4A15.4 15.4 0 0 1 18.2 4.7M26.4 33.4A15.4 15.4 0 0 0 28.6 7.2" /></svg>
export const SoundOn = p => <I {...p}><path d="M4 9.5v5M8 6v12M12 8.5v7M16 4v16M20 9.5v5" /></I>
export const SoundOff = p => <I {...p}><path d="M4 12h.01M8 12h.01M12 12h.01M16 12h.01M20 12h.01" strokeWidth="2.2" /></I>
export const Search = p => <I {...p}><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></I>
export const Tune = p => <I {...p}><path d="M4 8h9M19 8h1M4 16h1M11 16h9" /><circle cx="16" cy="8" r="2.6" /><circle cx="8" cy="16" r="2.6" /></I>
export const Close = p => <I {...p}><path d="m6 6 12 12M18 6 6 18" /></I>
export const Save = p => <I {...p}><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" /></I>
export const Parts = p => <I {...p}><path d="M4 7h16M4 12h16M4 17h10" /></I>
export const Chevron = p => <I width="14" height="14" {...p}><path d="m6 9.5 6 6 6-6" strokeWidth="2.2" /></I>
