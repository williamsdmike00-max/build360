import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarNav } from "@/components/dashboard/sidebar-nav";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { stageLabel } from "@/lib/business/constants";
import { signOut } from "@/app/(auth)/actions";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();
  const business = await getPrimaryBusiness(user.id);
  if (!business?.onboarding_completed_at) redirect("/onboarding");

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-screen overflow-y-auto border-r border-border bg-sidebar pb-6 lg:block">
        <div className="flex h-20 items-center px-6">
          <Logo />
        </div>
        <p className="kicker px-6 pb-3">Modules</p>
        <SidebarNav />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-20 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur lg:px-10">
          <MobileNav />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-semibold leading-tight">{business.name}</p>
            <p className="kicker truncate">{stageLabel(business.stage)}</p>
          </div>
          <ThemeToggle />
          <form action={signOut}>
            <Button variant="ghost" size="sm" type="submit">
              <LogOut /> <span className="hidden sm:inline">Sign out</span>
            </Button>
          </form>
        </header>
        <main id="main" className="flex-1 px-4 py-10 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
