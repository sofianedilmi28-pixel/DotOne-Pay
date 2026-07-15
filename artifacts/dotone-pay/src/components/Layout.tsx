import { Link, useLocation } from "wouter";
import { LayoutDashboard, Wallet, SendHorizontal, History, Bitcoin, CreditCard, Settings, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { OnboardingBanner } from "./OnboardingBanner";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/wallets", label: "Wallets", icon: Wallet },
  { href: "/send", label: "Send Money", icon: SendHorizontal },
  { href: "/transactions", label: "Transactions", icon: History },
  { href: "/crypto", label: "Crypto", icon: Bitcoin },
  { href: "/cards", label: "Cards", icon: CreditCard },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  if (location === "/login" || location === "/register") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-card flex flex-col fixed inset-y-0 left-0 z-10">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <Link href="/">
            <div className="flex items-center gap-2 text-primary font-bold text-xl tracking-tight cursor-pointer">
              <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
                <div className="w-2 h-2 bg-background rounded-full" />
              </div>
              DotOne
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} className="block">
                <div className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer",
                  isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}>
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border space-y-1">
          <Link href="/settings" className="block">
            <div className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer",
              location.startsWith("/settings") ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
            )}>
              <Settings className="w-4 h-4" />
              Settings
            </div>
          </Link>
          <Link href="/login" className="block">
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors cursor-pointer">
              <LogOut className="w-4 h-4" />
              Log Out
            </div>
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 pl-64 flex flex-col">
        <OnboardingBanner />
        <div className="max-w-6xl mx-auto w-full p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
