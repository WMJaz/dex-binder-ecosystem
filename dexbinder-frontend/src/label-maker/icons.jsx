// The app's own binder icons, drawn like the Lucide ones (24 × 24, 2px rounded lines, the colour of the text)

// My Binder (sidebar, menu, tour): a closed ring binder, three rings on the spine and a card on the cover
export function BinderIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="5" y="2" width="15" height="20" rx="2" />
      <path d="M3 7h4M3 12h4M3 17h4" />
      <rect x="10" y="7.5" width="6" height="9" rx="1" />
    </svg>
  );
}

// An empty binder's cover on the shelf: an open ring binder, a card pocket on each page and the rings in the middle
// (shown big, so its lines are thinner)
export function OpenBinderIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M12 4v16M10.5 8h3M10.5 12h3M10.5 16h3" />
      <rect x="4.5" y="7.5" width="4" height="9" rx="0.8" />
      <rect x="15.5" y="7.5" width="4" height="9" rx="0.8" />
    </svg>
  );
}
