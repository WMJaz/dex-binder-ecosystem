import { Bug, CircleCheck } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { cn } from "cn";
import { currencySign } from "./Currency";
import { Panel } from "./Panel";
import { ShinyMark, ThemeSwitch } from "./ThemeSwitch";
import { CoinsMenuIcon, InstallMenuIcon, MoonMenuIcon } from "./menuIcons";
import { useCurrency } from "./rates";
import { useScanDebug } from "./scandebug";
import { setPricePage, usePricePages } from "./pricepages";

const row = "flex min-h-13 w-full items-center gap-3 px-3 py-1.5 text-left text-sm font-semibold transition-colors hover:bg-muted";
function Group({ title, note, children }) {
  return (
    <section aria-label={title} className="space-y-1.5">
      <h3 className="px-1 text-xs font-bold text-muted-foreground">{title}</h3>
      <div className="divide-y overflow-hidden rounded-xl border bg-card">{children}</div>
      {note && <p className="px-1 text-xs text-muted-foreground">{note}</p>}
    </section>
  );
}

// Side menu › Settings (V 1.13.0): the price page switches (pricepages.js), and what used to sit in the menu itself: Dark
// mode, Currency, Install and (while debug mode is on) Debug mode. A drawer on a phone, a window on a wide screen.
export function Settings({ dark, shiny, shinyBurst, onTheme, onCurrency, onInstall, installed, onDebug, onClose }) {
  const { code } = useCurrency();
  const debug = useScanDebug();
  const pages = usePricePages();
  return (
    <Panel onClose={onClose} title="Settings" hideDescription description="Price pages, dark mode, currency and the app" data="settings" close bodyClassName="space-y-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Group title="Price pages" note="Off: shows your own prices and a link to the site instead.">
        {[["pc", "PriceCharting"], ["cl", "Collectr"]].map(([id, name]) => (
          <label key={id} className={cn(row, "cursor-pointer")} data-setting={`page-${id}`}>
            <span className="flex-1">Show {name}'s page</span>
            <Switch checked={pages[id]} onCheckedChange={(on) => setPricePage(id, on)} aria-label={`Show ${name}'s page`} />
          </label>
        ))}
      </Group>
      <Group title="Look and money">
        {/* the whole row is the switch: tap anywhere on it */}
        <button type="button" role="switch" aria-checked={Boolean(dark)} aria-label="Dark mode" onClick={onTheme} className={row} data-menu-theme>
          <MoonMenuIcon className="size-6 shrink-0" />
          <span className="flex-1">
            Dark mode
            {shiny && <ShinyMark />}
            <span className="block text-xs font-normal text-muted-foreground">
              {dark ? "On" : "Off"}
              {shiny && <span className="sr-only">, shiny</span>}
            </span>
          </span>
          <ThemeSwitch dark={dark} shiny={shiny} burst={shinyBurst} />
        </button>
        <button type="button" onClick={onCurrency} className={row} aria-label={`Currency: ${code || "Default"}`}>
          <CoinsMenuIcon className="size-6 shrink-0" />
          <span className="flex-1">Currency</span>
          <span className={cn("text-xs tabular-nums", code ? "font-bold text-primary" : "text-muted-foreground")}>{code ? `${currencySign(code)} ${code}` : "Default"}</span>
        </button>
      </Group>
      <Group title="App">
        {installed ? (
          <button type="button" onClick={onInstall} className={cn(row, "text-muted-foreground")} data-menu-install>
            <CircleCheck className="size-6 shrink-0 p-0.5 text-primary" />
            <span className="flex-1">App installed</span>
          </button>
        ) : (
          <button type="button" onClick={onInstall} className={cn(row, "text-primary")} data-menu-install>
            <InstallMenuIcon className="size-6 shrink-0" />
            <span className="flex-1">Install Dex-Binder</span>
          </button>
        )}
        {debug && (
          <button type="button" onClick={onDebug} className={cn(row, "bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/60")} data-menu-debug>
            <Bug className="size-6 shrink-0 p-0.5" />
            <span className="flex-1">Debug mode</span>
          </button>
        )}
      </Group>
    </Panel>
  );
}
