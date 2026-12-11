"use client"

import * as React from "react"
import { cn } from "cn"

/** A table never scrolls sideways: when its columns cannot fit, every row is shown as a card of
 *  "heading: value" lines instead (styled in app/globals.css). */
function useStacking() {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const box = ref.current
    const table = box?.querySelector("table")
    if (!box || !table) return
    let width = 0
    const check = () => {
      box.removeAttribute("data-stacked")
      if (!box.clientWidth || table.scrollWidth <= box.clientWidth + 1) return
      const headings = [...table.querySelectorAll("thead th")].map((th) => th.textContent?.trim() ?? "")
      table.querySelectorAll("tbody tr, tfoot tr").forEach((row) => {
        ;[...row.children].forEach((cell, i) => {
          if ((cell as HTMLTableCellElement).colSpan === 1) cell.setAttribute("data-label", headings[i] ?? "")
        })
      })
      box.setAttribute("data-stacked", "")
    }
    const resized = new ResizeObserver(([entry]) => {
      if (Math.abs(entry.contentRect.width - width) < 1) return
      width = entry.contentRect.width
      check()
    })
    const changed = new MutationObserver(check)
    resized.observe(box)
    changed.observe(table, { childList: true, subtree: true, characterData: true })
    check()
    return () => {
      resized.disconnect()
      changed.disconnect()
    }
  }, [])
  return ref
}

function Table({ className, ...props }: React.ComponentProps<"table">) {
  const box = useStacking()
  return (
    <div
      ref={box}
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[state=selected]:bg-muted",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium break-words text-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle break-words [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
