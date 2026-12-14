import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV = [
  { href: "/#method", label: "Method" },
  { href: "/#tools", label: "Tools" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#questions", label: "Questions" },
];

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto w-full max-w-[1240px] px-6 md:px-14">
        <div className="flex h-20 items-center justify-between border-b border-rule">
          <Logo />
          <nav aria-label="Main" className="hidden gap-9 text-sm md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="underline-offset-[6px] hover:underline">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Link href="/login" className="hidden text-sm underline-offset-[6px] hover:underline sm:inline">
              Log in
            </Link>
            <Link href="/register" className="border border-rule px-4 py-2.5 text-sm hover:bg-foreground hover:text-background">
              Start free
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="mx-auto w-full max-w-[1240px] px-6 md:px-14">
        <div className="grid gap-10 border-t border-rule py-14 text-sm md:grid-cols-[2fr_1fr_1fr_2fr]">
          <div className="space-y-3">
            <Logo />
            <p className="max-w-xs text-muted-foreground">A business advisor for owners at every stage, from first idea to selling the company.</p>
          </div>
          <div className="space-y-2.5">
            <p className="kicker mb-4">Product</p>
            <Link className="block hover:underline" href="/#method">Method</Link>
            <Link className="block hover:underline" href="/#pricing">Pricing</Link>
            <Link className="block hover:underline" href="/register">Free assessment</Link>
          </div>
          <div className="space-y-2.5">
            <p className="kicker mb-4">Legal</p>
            <Link className="block hover:underline" href="/terms">Terms</Link>
            <Link className="block hover:underline" href="/privacy">Privacy</Link>
            <Link className="block hover:underline" href="/refunds">Refunds</Link>
            <Link className="block hover:underline" href="/disclaimer">Disclaimer</Link>
          </div>
          <div>
            <p className="kicker mb-4">The fine print</p>
            <p className="text-muted-foreground">
              BUILD360 provides planning tools and general business information. It is not legal, tax, accounting or
              investment advice, and it cannot guarantee results.
            </p>
          </div>
        </div>
        <p className="border-t border-border py-6 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
          © {new Date().getFullYear()} BUILD360
        </p>
      </footer>
    </div>
  );
}
