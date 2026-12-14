import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="grid min-h-screen lg:grid-cols-[5fr_7fr]">
      <aside className="hidden flex-col justify-between bg-navy p-12 text-paper lg:flex">
        <Logo light />
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-paper/60">The BUILD360 method</p>
          <p className="mt-5 font-display text-4xl leading-[1.1] tracking-[-0.02em]">
            Validate. Understand. Invest. Launch. Systemize. <em className="text-gold-bright">Improve.</em>
          </p>
        </div>
        <p className="max-w-sm text-sm text-paper/60">
          Planning tools and general information, not legal, tax or financial advice.
        </p>
      </aside>
      <div className="flex flex-col items-center justify-center px-6 py-12">
        <Logo className="mb-10 lg:hidden" />
        <div className="w-full max-w-md">{children}</div>
      </div>
    </main>
  );
}
