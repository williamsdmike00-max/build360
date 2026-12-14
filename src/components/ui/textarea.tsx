import * as React from "react";
import { cn } from "@/lib/utils";

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "flex min-h-24 w-full border border-input bg-transparent px-3 py-2 text-base placeholder:text-muted-foreground/70 focus-visible:border-rule focus-visible:outline-none disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}
