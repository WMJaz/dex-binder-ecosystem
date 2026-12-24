// An empty binder's cover on the shelf: the loading animation's binder at the moment it opens on its first page
// (loading.css: the red cover, the page with its three holes and nine pockets, the first one holding a gold card)
const POCKETS = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => [83 + col * 19.6, 8 + row * 29.4]));

export function OpenBinderIcon({ className }) {
  return (
    <svg viewBox="0 0 145 100" className={className} aria-hidden="true">
      <rect x="0.5" y="0.5" width="72" height="99" rx="7" fill="#a32d2d" />
      <rect x="73.2" y="1.2" width="70.6" height="97.6" rx="6.5" fill="#fcebeb" stroke="#a32d2d" strokeWidth="1.6" />
      {[17.6, 50, 82.4].map((y) => (
        <circle key={y} cx="77.8" cy={y} r="1.5" fill="#a32d2d" />
      ))}
      {POCKETS.map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="16.2" height="25.8" rx="1.8" fill={i === 0 ? "#fac775" : "#f7c1c1"} />
      ))}
    </svg>
  );
}
