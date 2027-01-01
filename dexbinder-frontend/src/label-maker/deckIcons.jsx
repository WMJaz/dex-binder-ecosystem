// The Deck Builder's own pictures (V 1.14.11), in the app logo's colours and with its gold ring. Fixed colours, so they
// look the same in light and dark mode. Chosen from samples: "Emblems" for the formats, "Closed box with plus" for a deck
// with no cards.

const EMBLEMS = {
  standard: (
    <>
      <circle cx="50" cy="50" r="47" fill="#FAC775" />
      <circle cx="50" cy="50" r="38" fill="#FCEBEB" />
      <circle cx="50" cy="50" r="35" fill="#A32D2D" />
      <path d="M50 15a35 35 0 0 1 0 70Z" fill="#7F2020" opacity=".55" />
      <path fill="#fff" stroke="#fff" strokeWidth="3.99" strokeLinejoin="round" d="M50.0 26.6L56.6 42.5L73.7 43.9L60.7 55.1L64.7 71.8L50.0 62.8L35.3 71.8L39.3 55.1L26.3 43.9L43.4 42.5Z" />
    </>
  ),
  expanded: (
    <>
      <circle cx="50" cy="50" r="47" fill="#FAC775" />
      <circle cx="50" cy="50" r="38" fill="#FCEBEB" />
      <circle cx="50" cy="50" r="35" fill="#378ADD" />
      <path d="M50 15a35 35 0 0 1 0 70Z" fill="#185FA5" opacity=".55" />
      <g transform="translate(50 50) scale(1.45)">
        <rect x="-15" y="-13" width="17" height="24" rx="3" fill="#85B7EB" stroke="#7F2020" strokeWidth="2" />
        <rect x="-8.5" y="-11" width="17" height="24" rx="3" fill="#FAC775" stroke="#7F2020" strokeWidth="2" />
        <rect x="-2" y="-9" width="17" height="24" rx="3" fill="#fff" stroke="#7F2020" strokeWidth="2" />
        <rect x="1.5" y="-5.5" width="10" height="8" rx="1.5" fill="#EF9F27" />
      </g>
    </>
  ),
  glc: (
    <>
      <circle cx="50" cy="50" r="47" fill="#A32D2D" />
      <circle cx="50" cy="50" r="38" fill="#FCEBEB" />
      <circle cx="50" cy="50" r="35" fill="#A32D2D" />
      <path d="M50 15a35 35 0 0 1 0 70Z" fill="#7F2020" opacity=".55" />
      <polygon points="73.3,63.4 50.0,76.9 26.7,63.4 26.7,36.6 50.0,23.1 73.3,36.6" fill="#EF9F27" />
      <path fill="#FAC775" d="M50 23.12L73.39 36.56V63.44L50 50Z" />
      <path fill="#fff" opacity=".85" d="M50 23.12L26.61 36.56L50 50Z" />
      <polygon points="61.2,56.5 50.0,62.9 38.8,56.5 38.8,43.5 50.0,37.1 61.2,43.5" fill="#A32D2D" stroke="#fff" strokeWidth="2.69" strokeLinejoin="round" />
    </>
  ),
  battle: (
    <>
      <circle cx="50" cy="50" r="47" fill="#FAC775" />
      <circle cx="50" cy="50" r="38" fill="#FCEBEB" />
      <circle cx="50" cy="50" r="35" fill="#9A6A3A" />
      <path d="M50 15a35 35 0 0 1 0 70Z" fill="#633806" opacity=".55" />
      <g transform="translate(50 50) scale(1.45)">
        <rect x="-8" y="-16" width="9" height="16" rx="2" fill="#85B7EB" stroke="#fff" strokeWidth="1.6" transform="rotate(-10)" />
        <rect x="0" y="-17" width="9" height="16" rx="2" fill="#FAC775" stroke="#fff" strokeWidth="1.6" transform="rotate(8)" />
        <path fill="#fff" d="M-15-2h30v15a3 3 0 0 1-3 3h-24a3 3 0 0 1-3-3Z" />
        <path fill="#EF9F27" d="M-15-2h-5l4 7h15l1-7ZM15-2h5l-4 7h-15l-1-7Z" />
      </g>
    </>
  ),
  free: (
    <>
      <circle cx="50" cy="50" r="47" fill="#FAC775" />
      <circle cx="50" cy="50" r="38" fill="#FCEBEB" />
      <circle cx="50" cy="50" r="35" fill="#639922" />
      <path d="M50 15a35 35 0 0 1 0 70Z" fill="#3B6D11" opacity=".55" />
      <circle cx="50" cy="50" r="24.96" fill="#fff" />
      <circle cx="41.36" cy="44.56" r="3.2" fill="#7F2020" />
      <circle cx="58.64" cy="44.56" r="3.2" fill="#7F2020" />
      <path d="M37.84 55.12a12.8 12.8 0 0 0 24.32 0" fill="none" stroke="#7F2020" strokeWidth="4.16" strokeLinecap="round" />
    </>
  ),
};
// A deck format's emblem (formats.js ids)
export const FormatEmblem = ({ id, className }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true" data-emblem={id}>
    {EMBLEMS[id]}
  </svg>
);

export const EmptyDeckIcon = ({ className }) => (
  <svg viewBox="42 16 130 130" className={className} aria-hidden="true" data-empty-deck>
    <path fill="#7F2020" d="M130 34l20-11v98l-20 17Z" />
    <path fill="#E24B4A" d="M52 34l20-11h78l-20 11Z" />
    <rect x="50" y="34" width="81" height="104" rx="8" fill="#A32D2D" stroke="#FCEBEB" strokeWidth="3" />
    <path fill="#7F2020" d="M51.5 42a8 8 0 0 1 8-6.5h62a8 8 0 0 1 8 6.5v20h-25a14 14 0 0 1-28 0h-25Z" />
    <circle cx="90.5" cy="96" r="24" fill="#FAC775" />
    <circle cx="90.5" cy="96" r="16.8" fill="#A32D2D" />
    <rect x="82.58" y="84" width="15.84" height="24" rx="2.4" fill="#fff" />
    <rect x="84.98" y="86.4" width="11.04" height="9.6" rx="1.2" fill="#EF9F27" />
    <circle cx="146" cy="118" r="19" fill="#FAC775" stroke="#fff" strokeWidth="3" />
    <path d="M136.88 118h18.24M146 108.88v18.24" stroke="#A32D2D" strokeWidth="5.32" strokeLinecap="round" />
  </svg>
);
