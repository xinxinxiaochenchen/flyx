import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      className={cn(
        "liquid-glass-input flex min-h-[84px] w-full rounded-xl border px-3 py-2 text-sm placeholder:text-default-400 transition-[border-color,box-shadow,background-color] duration-150 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      data-slot="textarea"
      {...props}
    />
  );
}

export { Textarea };
