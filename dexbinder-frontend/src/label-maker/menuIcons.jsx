// The menu's coloured icons (sidebar, and the tour's lists). The five pages are built on the app's red binder logo:
// My Binder with a trainer behind it, My Dex shining its light on a card, Advance Finder with a magnifying glass,
// Price Compare's scale weighing two cards on top of it, and Slab Label Maker's slab holding it. The tools are
// small flat pictures in the same colours. Their colours are fixed, so they look the same in light and dark mode.

// The app's logo (the same drawing as app-icon and the loading binder), 120 × 164, to be placed with a transform
function Logo(props) {
  return (
    <g {...props}>
      <rect x="2" y="2" width="116" height="160" rx="10" fill="#A32D2D" stroke="#FCEBEB" strokeWidth="4" />
      <rect x="-4" y="30" width="18" height="8" rx="4" fill="#FAC775" />
      <rect x="-4" y="78" width="18" height="8" rx="4" fill="#FAC775" />
      <rect x="-4" y="126" width="18" height="8" rx="4" fill="#FAC775" />
      <circle cx="30" cy="24" r="8" fill="#85B7EB" stroke="#FFFFFF" strokeWidth="3" />
      <circle cx="47" cy="24" r="4" fill="#FAC775" />
      <circle cx="59" cy="24" r="4" fill="#FFFFFF" />
      <circle cx="62" cy="84" r="30" fill="#FAC775" />
      <circle cx="62" cy="84" r="21" fill="#A32D2D" />
      <rect x="52" y="69" width="20" height="29" rx="3" fill="#FFFFFF" />
      <rect x="55" y="72" width="14" height="12" rx="1.5" fill="#EF9F27" />
      <rect x="34" y="134" width="56" height="7" rx="3.5" fill="#FAC775" />
    </g>
  );
}
// A small card: gold, or blue
function MiniCard({ blue, big, ...props }) {
  const [w, h, r] = big ? [56, 78, 6] : [30, 42, 4];
  return (
    <g {...props}>
      <rect x="0" y="0" width={w} height={h} rx={r} fill={blue ? "#85B7EB" : "#FAC775"} stroke="#fff" strokeWidth={big ? 4 : 3} />
      <rect x={w * 0.13} y={h * 0.11} width={w * 0.74} height={h * 0.38} rx="2.5" fill={blue ? "#E6F1FB" : "#85B7EB"} />
      <rect x={w * 0.13} y={h * 0.58} width={w * 0.74} height={h * 0.07} rx="2" fill={blue ? "#185FA5" : "#BA7517"} />
      {big && <rect x={w * 0.13} y={h * 0.7} width={w * 0.54} height={h * 0.07} rx="2" fill="#BA7517" opacity=".6" />}
    </g>
  );
}
const Svg = ({ className, box = "0 0 200 200", children }) => (
  <svg viewBox={box} className={className} aria-hidden="true">
    {children}
  </svg>
);

export const BinderMenuIcon = ({ className }) => (
  <Svg className={className}>
    <circle cx="135" cy="62" r="34" fill="#378ADD" />
    <path d="M78 170a57 52 0 0 1 114 0Z" fill="#378ADD" />
    <Logo transform="translate(18 40) scale(0.88)" />
  </Svg>
);
export const DexMenuIcon = ({ className }) => (
  <Svg className={className}>
    <Logo transform="translate(6 30) scale(0.86)" />
    <path d="M38 52 L150 92 L150 178 L38 60Z" fill="#85B7EB" opacity=".55" />
    <MiniCard big transform="translate(124 96) rotate(8)" />
  </Svg>
);
export const FinderMenuIcon = ({ className }) => (
  <Svg className={className}>
    <Logo transform="translate(14 14) scale(0.9)" />
    <path d="M152 152 188 188" stroke="#633806" strokeWidth="20" strokeLinecap="round" />
    <circle cx="132" cy="132" r="36" fill="#E6F1FB" fillOpacity=".75" stroke="#EF9F27" strokeWidth="12" />
    <path d="M114 122a20 20 0 0 1 14-14" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
  </Svg>
);
export const CompareMenuIcon = ({ className }) => (
  <Svg className={className}>
    <Logo transform="translate(70 104) scale(0.5)" />
    <rect x="96" y="34" width="8" height="72" fill="#BA7517" />
    <rect x="18" y="34" width="164" height="12" rx="6" fill="#EF9F27" transform="rotate(-12 100 40)" />
    <circle cx="100" cy="30" r="10" fill="#EF9F27" />
    <path d="M34 58 16 130M34 58 52 130M166 23 148 95M166 23 184 95" stroke="#BA7517" strokeWidth="4" />
    <MiniCard transform="translate(19 88)" />
    <MiniCard blue transform="translate(151 53)" />
    <path d="M6 130h56a28 16 0 0 1-56 0Z" fill="#E24B4A" />
    <path d="M138 95h56a28 16 0 0 1-56 0Z" fill="#E24B4A" />
  </Svg>
);
// Deck Builder: a deck, three cards fanned out over the binder
export const DeckMenuIcon = ({ className }) => (
  <Svg className={className}>
    <Logo transform="translate(4 28) scale(0.8)" />
    <MiniCard big blue transform="translate(74 84) rotate(-16)" />
    <MiniCard big transform="translate(106 74)" />
    <MiniCard big blue transform="translate(146 72) rotate(16)" />
  </Svg>
);
export const SlabMenuIcon = ({ className }) => (
  <Svg className={className}>
    <rect x="42" y="4" width="116" height="192" rx="14" fill="#E6F1FB" stroke="#878787" strokeWidth="5" />
    <rect x="52" y="14" width="96" height="36" rx="5" fill="#E24B4A" />
    <rect x="60" y="22" width="52" height="7" rx="3.5" fill="#fff" />
    <rect x="60" y="35" width="36" height="7" rx="3.5" fill="#fff" opacity=".8" />
    <rect x="122" y="20" width="20" height="24" rx="3" fill="#fff" />
    <Logo transform="translate(62 62) scale(0.6)" />
  </Svg>
);

// ---- The tools (24 × 24)
const Tool = ({ className, children }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    {children}
  </svg>
);
export const BackupMenuIcon = ({ className }) => (
  <Tool className={className}>
    <ellipse cx="11" cy="5.5" rx="8" ry="3" fill="#85B7EB" />
    <path d="M3 5.5v12c0 1.7 3.6 3 8 3s8-1.3 8-3v-12c0 1.7-3.6 3-8 3s-8-1.3-8-3Z" fill="#378ADD" />
    <path d="M3 11.5c0 1.7 3.6 3 8 3s8-1.3 8-3" fill="none" stroke="#E6F1FB" strokeWidth="1" />
    <circle cx="18.5" cy="18" r="4.3" fill="#3B6D11" stroke="#fff" strokeWidth="1.2" />
    <path d="M18.5 20.2v-4.2M16.8 17.6l1.7-1.7 1.7 1.7" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </Tool>
);
export const MoonMenuIcon = ({ className }) => (
  <Tool className={className}>
    <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a6.6 6.6 0 0 0 11 11Z" fill="#FAC775" stroke="#BA7517" strokeWidth="1.1" />
    <circle cx="17.5" cy="5" r="1.1" fill="#EF9F27" />
    <circle cx="20.3" cy="9" r="0.8" fill="#EF9F27" />
  </Tool>
);
export const CoinsMenuIcon = ({ className }) => (
  <Tool className={className}>
    <circle cx="9" cy="9" r="7" fill="#EF9F27" stroke="#BA7517" strokeWidth="1" />
    <circle cx="15.5" cy="15.5" r="7" fill="#FAC775" stroke="#BA7517" strokeWidth="1" />
    <path d="M15.5 12v7M13.6 13.6h2.9a1.3 1.3 0 0 1 0 2.6h-1.9a1.3 1.3 0 0 0 0 2.6h2.9" fill="none" stroke="#854F0B" strokeWidth="1.1" strokeLinecap="round" />
  </Tool>
);
export const OfflineMenuIcon = ({ className }) => (
  <Tool className={className}>
    <path d="M2 8.8a15 15 0 0 1 20 0" fill="none" stroke="#B3B3B3" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M5 12.6a10 10 0 0 1 14 0" fill="none" stroke="#B3B3B3" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M8.5 16.4a5 5 0 0 1 7 0" fill="none" stroke="#878787" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="12" cy="20" r="1.5" fill="#878787" />
    <path d="M3 3l18 18" stroke="#E24B4A" strokeWidth="2.4" strokeLinecap="round" />
  </Tool>
);
export const NotesMenuIcon = ({ className }) => (
  <Tool className={className}>
    <rect x="4" y="2.5" width="14" height="19" rx="2" fill="#FAEEDA" stroke="#BA7517" strokeWidth="1" />
    <path d="M7 7h8M7 10.5h8M7 14h5" stroke="#854F0B" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M15 15.5h6v6.5l-3-1.8-3 1.8Z" fill="#E24B4A" />
  </Tool>
);
export const SettingsMenuIcon = ({ className }) => (
  <Tool className={className}>
    <g fill="#878787">
      {[0, 45, 90, 135].map((a) => (
        <rect key={a} x="10" y="1.5" width="4" height="21" rx="1.3" transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="7.8" />
    </g>
    <circle cx="12" cy="12" r="5" fill="#E6F1FB" />
    <circle cx="12" cy="12" r="2.6" fill="#E24B4A" />
  </Tool>
);
export const InstallMenuIcon = ({ className }) => (
  <Tool className={className}>
    <rect x="5.5" y="1.5" width="13" height="21" rx="2.5" fill="#444444" />
    <rect x="7" y="3.5" width="10" height="15" rx="1" fill="#E6F1FB" />
    <circle cx="12" cy="20.5" r="0.9" fill="#B3B3B3" />
    <path d="M12 6.5v7.5M9 11l3 3 3-3" fill="none" stroke="#E24B4A" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  </Tool>
);
