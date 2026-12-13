import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", {
  variants: {
    variant: {
      default: "bg-secondary text-secondary-foreground",
      gold: "bg-gold/15 text-[#8a6d12] dark:text-gold",
      success: "bg-success/15 text-[#0f7a37] dark:text-success",
      warning: "bg-warning/15 text-[#9a5404] dark:text-warning",
      destructive: "bg-destructive/15 text-[#b91c1c] dark:text-destructive",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
