import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "cx-field flex field-sizing-content min-h-16 w-full py-3 text-base transition-[color,box-shadow] outline-none disabled:cursor-not-allowed md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
