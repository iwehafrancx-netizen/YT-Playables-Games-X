const svg = (body, vb = '0 0 24 24') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  play: svg('<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/>'),
  pause: svg('<rect x="6" y="4" width="4.5" height="16" rx="1.6"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.6"/>'),
  home: svg('<path d="M3.5 11.2 12 4l8.5 7.2V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>'),
  retry: svg('<path d="M20 12a8 8 0 1 1-2.6-5.9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M20.5 3.5v5h-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  next: svg('<path d="M8.5 4.5 16 12l-7.5 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  back: svg('<path d="M15.5 4.5 8 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  gear: svg('<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm9 4.7v-2.4l-2.5-.6a7 7 0 0 0-.7-1.6l1.4-2.2-1.7-1.7-2.2 1.4a7 7 0 0 0-1.6-.7L13.2 3h-2.4l-.6 2.5a7 7 0 0 0-1.6.7L6.4 4.8 4.7 6.5l1.4 2.2a7 7 0 0 0-.7 1.6L3 10.8v2.4l2.5.6c.2.6.4 1.1.7 1.6l-1.4 2.2 1.7 1.7 2.2-1.4c.5.3 1 .5 1.6.7l.5 2.4h2.4l.6-2.5c.6-.2 1.1-.4 1.6-.7l2.2 1.4 1.7-1.7-1.4-2.2c.3-.5.5-1 .7-1.6z"/>'),
  shop: svg('<path d="M8.5 3 4 5.5 2.5 10l3.5 1.2V21h12v-9.8l3.5-1.2L20 5.5 15.5 3a3.5 3.5 0 0 1-7 0z"/>'),
  coin: svg('<circle cx="12" cy="12" r="9.5" fill="#ffd23f" stroke="#e0a800" stroke-width="1.5"/><path d="M12 7.5v9M9.6 9.6h3.6a1.5 1.5 0 0 1 0 3h-2.4a1.5 1.5 0 0 0 0 3h3.6" fill="none" stroke="#b07d00" stroke-width="1.7" stroke-linecap="round"/>'),
  people: svg('<circle cx="8" cy="6.5" r="2.6"/><circle cx="16" cy="6.5" r="2.6"/><path d="M3.5 19v-4.5a4.5 4.5 0 0 1 9 0V19zM11.5 19v-4.5a4.5 4.5 0 0 1 9 0V19z"/>'),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.6"/>'),
  crown: svg('<path d="M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5z"/><rect x="5" y="19.5" width="14" height="2" rx="1"/>'),
  clock: svg('<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 7v5.5l3.5 2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
  skull: svg('<path d="M12 3a8 8 0 0 0-8 8c0 2.6 1.3 4.5 3 5.6V20h3v-2h1v2h2v-2h1v2h3v-3.4c1.7-1.1 3-3 3-5.6a8 8 0 0 0-8-8z"/><circle cx="9" cy="11.5" r="2" fill="#fff"/><circle cx="15" cy="11.5" r="2" fill="#fff"/>'),
  sound: svg('<path d="M4 9h4l5-4.5v15L8 15H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  music: svg('<path d="M9 18V5.5l11-2.5v12.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="6.5" cy="18" r="3"/><circle cx="17.5" cy="15.5" r="3"/>'),
  bolt: svg('<path d="M13.5 2 5 13.5h6L9.5 22 19 9.5h-6z"/>'),
  magnet: svg('<path d="M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0z"/><path d="M5 4h4v3H5zM15 4h4v3h-4z" fill="#fff" opacity=".7"/>'),
  shield: svg('<path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z"/>'),
  plus: svg('<path d="M12 4v16M4 12h16" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>'),
};

/** Little pictures of the leader hats for the shop. */
export const HAT_ICONS = {
  none: svg('<circle cx="12" cy="14" r="7" fill="#d9dce3"/><path d="M6 6l12 12" stroke="#9aa0ad" stroke-width="2.4" stroke-linecap="round"/>'),
  cap: svg('<path d="M4 15a8 8 0 0 1 16 0z" fill="#ff4d5e"/><path d="M12 15h10a2 2 0 0 1-2 2h-8z" fill="#d9283a"/>'),
  crown: svg('<path d="M3 9l4.5 4L12 5l4.5 8L21 9l-2 10H5z" fill="#ffcc33" stroke="#c48a00" stroke-width="1.2"/><circle cx="12" cy="15" r="1.6" fill="#ff4d5e"/>'),
  cowboy: svg('<path d="M8 13l1-6c.3-1.5 5.7-1.5 6 0l1 6z" fill="#9a6334"/><ellipse cx="12" cy="14.5" rx="10" ry="2.6" fill="#7d4c22"/>'),
  party: svg('<path d="M12 2 6 20h12z" fill="#ff6fcf"/><path d="M9 12h6M7.7 16h8.6" stroke="#ffee55" stroke-width="1.8"/><circle cx="12" cy="2.5" r="2" fill="#ffee55"/>'),
  viking: svg('<path d="M5 16a7 7 0 0 1 14 0z" fill="#9aa3ad"/><path d="M5 14C2 12 2 8 3.5 6 4 9 5 10.5 7 11.5zM19 14c3-2 3-6 1.5-8-.5 3-1.5 4.5-3.5 5.5z" fill="#fff3d6"/>'),
  tophat: svg('<rect x="7.5" y="4" width="9" height="11" rx="1" fill="#22232a"/><rect x="7.5" y="11.5" width="9" height="2" fill="#ff4d5e"/><rect x="3" y="15" width="18" height="2.6" rx="1.3" fill="#22232a"/>'),
  halo: svg('<ellipse cx="12" cy="9" rx="8" ry="3" fill="none" stroke="#ffd23f" stroke-width="2.6"/><circle cx="12" cy="17" r="4" fill="#d9dce3"/>'),
};

export const icon = (name) => ICONS[name] ?? '';
