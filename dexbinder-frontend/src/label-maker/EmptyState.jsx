// An empty state (nothing found, nothing yet): a picture, a title, a line and the buttons to get out of it.
// The picture is the empty binder (EmptyBinderIcon: with a magnifying glass for search, the default), or any icon.
// data: what it is (data-empty-state), for tests and the tour
import { cn } from "cn";
import { EmptyBinderIcon } from "./icons";

export function EmptyState({ icon, search = true, title, text, data, children, className }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-1 px-6 py-10 text-center", className)} role="status" data-empty-state={data}>
      {icon || <EmptyBinderIcon search={search} className="mb-3 w-32" />}
      <p className="text-base font-bold break-words">{title}</p>
      {text && <p className="text-sm text-muted-foreground">{text}</p>}
      {children && <div className="mt-3 flex flex-wrap items-center justify-center gap-2">{children}</div>}
    </div>
  );
}
