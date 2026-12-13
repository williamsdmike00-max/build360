import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2 font-bold tracking-tight", className)} aria-label="BUILD360 home">
      <span className="grid size-8 place-items-center rounded-md bg-gold text-sm font-black text-navy">B</span>
      <span className={cn("text-lg", light ? "text-white" : "text-foreground")}>
        BUILD<span className="text-gold">360</span>
      </span>
    </Link>
  );
}
