import * as React from "react"
import { ChevronDownIcon } from "lucide-react"
import { cn } from "cn"

/**
 * A styled native <select>. Deliberately not a custom listbox: inside a modal sheet on a
 * phone the OS picker is the most reliable and accessible control, and the stays explorer
 * already uses the same pattern. Options inherit the live chapter colours so they stay
 * readable on both the obsidian and the stone surfaces.
 */
function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        data-slot="select"
        className={cn(
          "h-10 w-full appearance-none rounded-lg border border-input bg-transparent pr-9 pl-3 text-sm text-[color:var(--ink)] transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive [&>option]:bg-[color:var(--surface)] [&>option]:text-[color:var(--ink)]",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 opacity-60"
      />
    </div>
  )
}

export { NativeSelect }
