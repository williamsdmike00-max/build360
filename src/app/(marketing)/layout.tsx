import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV = [
  { href: "/#features", label: "Features" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
];

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-navy/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo light />
          <nav aria-label="Main" className="hidden gap-6 text-sm text-white/80 md:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="hover:text-white">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle className="text-white hover:bg-white/10" />
            <Button asChild variant="ghost" className="hidden text-white hover:bg-white/10 sm:inline-flex">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild variant="gold">
              <Link href="/register">Get started</Link>
            </Button>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t bg-navy text-white/70">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 text-sm md:grid-cols-4">
          <div className="space-y-3">
            <Logo light />
            <p>An AI business advisor for entrepreneurs at every stage.</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-white">Product</p>
            <Link className="block hover:text-white" href="/#features">Features</Link>
            <Link className="block hover:text-white" href="/#pricing">Pricing</Link>
            <Link className="block hover:text-white" href="/register">Free assessment</Link>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-white">Legal</p>
            <Link className="block hover:text-white" href="/terms">Terms of Service</Link>
            <Link className="block hover:text-white" href="/privacy">Privacy Policy</Link>
            <Link className="block hover:text-white" href="/refunds">Refund and Cancellation</Link>
            <Link className="block hover:text-white" href="/disclaimer">AI and Financial Disclaimer</Link>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-white">Important</p>
            <p>
              BUILD360 provides planning tools and general business information. It is not legal, tax, accounting or
              investment advice, and it cannot guarantee business results.
            </p>
          </div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-xs">© {new Date().getFullYear()} BUILD360</p>
      </footer>
    </div>
  );
}
