import { useEffect, useRef, useState } from "react";
import { labelHTML } from "./label";

const PX_PER_MM = 96 / 25.4;

// Labels drawn at their real size, then zoomed to fit the space
export default function Preview({ items, width, height }) {
  const ref = useRef(null);
  const [space, setSpace] = useState(320);

  useEffect(() => {
    const watcher = new ResizeObserver(([entry]) => setSpace(entry.contentRect.width));
    watcher.observe(ref.current);
    return () => watcher.disconnect();
  }, []);

  const zoom = Math.min(2.2, space / (width * PX_PER_MM + 4));

  return (
    <div ref={ref} className="flex w-full min-w-0 flex-col gap-4 overflow-hidden">
      {items.length === 0 && <p className="text-sm text-muted-foreground">No labels yet.</p>}
      {items.map((it) => (
        <div key={it.id} style={{ height: height * PX_PER_MM * zoom }}>
          <div className="w-max origin-top-left shadow-md" style={{ transform: `scale(${zoom})` }} dangerouslySetInnerHTML={{ __html: labelHTML(it, false) }} />
        </div>
      ))}
    </div>
  );
}
