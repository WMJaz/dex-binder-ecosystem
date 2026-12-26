import { useState } from "react";
import { cn } from "cn";
import { usePreview, useSlow } from "./previews";
export { usePreview, useSlow };

// A card's blurry preview (a data: picture from previews.js), filling its card-shaped box with a card's round corners.
// faded: as the picture of a card you don't own (My Dex)
export function Preview({ src, faded, className }) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      data-preview
      className={cn("block size-full object-fill", faded && "opacity-35 grayscale", className)}
      style={{ borderRadius: "4.5% / 3.2%" }}
    />
  );
}

// A small card picture (lists) with its preview behind it until the picture has loaded and covers it
export function PreviewBehind({ src, onError, className }) {
  const preview = usePreview(src);
  const [loaded, setLoaded] = useState(false);
  const slow = useSlow(loaded, src);
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onLoad={() => setLoaded(true)}
      onError={onError}
      className={className}
      style={preview && slow && !loaded ? { backgroundImage: `url("${preview}")`, backgroundSize: "100% 100%" } : undefined}
    />
  );
}
