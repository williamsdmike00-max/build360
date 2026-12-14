import * as React from "react";
import { cn } from "@/lib/utils";

/** Accessible native select styled to match the design system. */
export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "flex h-11 w-full border-0 border-b border-input bg-transparent px-0 py-2 text-base focus-visible:border-rule focus-visible:shadow-[0_1px_0_0_var(--rule)] focus-visible:outline-none disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}
