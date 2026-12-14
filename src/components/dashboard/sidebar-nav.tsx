"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULES, moduleHref } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Modules" className="space-y-0.5 px-3">
      {MODULES.map((m) => {
        const href = moduleHref(m.slug);
        const active = m.slug ? pathname.startsWith(href) : pathname === "/dashboard";
        return (
          <Link
            key={m.slug || "overview"}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 border-l-2 border-transparent px-3 py-2 text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
              active && "border-gold bg-sidebar-accent font-medium text-sidebar-foreground",
            )}
          >
            <m.icon className={cn("size-4 shrink-0 opacity-70", active && "text-gold opacity-100")} strokeWidth={1.5} aria-hidden />
            <span className="truncate">{m.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
