import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, type, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      type={type}
      className={cn(
        "flex h-11 w-full border-0 border-b border-input bg-transparent px-0 py-2 text-base placeholder:text-muted-foreground/70 focus-visible:border-rule focus-visible:shadow-[0_1px_0_0_var(--rule)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}
