// One "pick one of a few" bar (V 1.12.x): shadcn Toggle Group underneath, in the app's grey-box look
// (components/ui/toggle-group.jsx). options: [[value, name, disabled?], …]; values can be numbers or true/false.
// One option is always chosen: tapping the chosen one again changes nothing.
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export function ChoiceBar({ label, value, options, onChange, className, itemClassName, ...props }) {
  const key = (v) => String(v);
  return (
    <ToggleGroup
      type="single"
      aria-label={label}
      value={key(value)}
      onValueChange={(v) => {
        if (!v) return; // the chosen one tapped again
        const hit = options.find(([o]) => key(o) === v);
        if (hit && key(hit[0]) !== key(value)) onChange(hit[0]);
      }}
      className={className}
      {...props}
    >
      {options.map(([v, name, off]) => (
        <ToggleGroupItem key={key(v)} value={key(v)} disabled={off} className={itemClassName}>
          {name}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
