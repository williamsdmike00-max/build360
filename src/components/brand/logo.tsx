import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="BUILD360 home"
      className={cn("font-display text-2xl font-semibold tracking-[-0.02em]", light ? "text-paper" : "text-foreground", className)}
    >
      Build<span className={light ? "text-gold-bright" : "text-gold"}>360</span>
    </Link>
  );
}
