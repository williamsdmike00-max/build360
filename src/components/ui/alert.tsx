import * as React from "react";
import { cn } from "@/lib/utils";

const tones = {
  info: "border-l-muted-foreground bg-muted/60",
  success: "border-l-success bg-success/5",
  warning: "border-l-warning bg-warning/5",
  error: "border-l-destructive bg-destructive/5",
};

export function Alert({ tone = "info", className, ...props }: React.HTMLAttributes<HTMLDivElement> & { tone?: keyof typeof tones }) {
  return <div role={tone === "error" ? "alert" : "status"} className={cn("border-l-2 px-4 py-3 text-sm", tones[tone], className)} {...props} />;
}
