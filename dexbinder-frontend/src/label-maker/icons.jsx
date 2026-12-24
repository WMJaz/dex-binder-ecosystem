// The app's own binder icon, drawn like the Lucide ones (24 × 24, 2px rounded lines, the colour of the text)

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
