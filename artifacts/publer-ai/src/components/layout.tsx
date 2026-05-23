import { type ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useLanguage } from "@/lib/language-context";
import {
  MessageSquare,
  BarChart3,
  Share2,
  LogOut,
  Menu,
  X,
  Bot,
  ChevronRight,
  Globe,
} from "lucide-react";

export default function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/chat", label: t("Chat"), icon: MessageSquare },
    { href: "/analytics", label: t("Analytics"), icon: BarChart3 },
    { href: "/publer", label: t("Publer"), icon: Share2 },
  ];

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className={cn(
        "flex flex-col w-64 shrink-0 bg-sidebar border-r border-sidebar-border transition-transform duration-200 z-30",
        "fixed inset-y-0 left-0 md:relative md:translate-x-0",
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-sidebar-border">
          <div className="w-8 h-8 bg-gradient-to-br from-cyan-500 to-purple-600 rounded-lg flex items-center justify-center shrink-0 shadow-lg shadow-cyan-500/25">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="font-bold text-sm text-sidebar-foreground">Publer AI</p>
            <p className="text-[10px] text-muted-foreground">Platform</p>
          </div>
          <button
            className="ml-auto md:hidden text-muted-foreground hover:text-foreground"
            onClick={() => setMobileOpen(false)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = location.startsWith(href);
            return (
              <Link key={href} href={href}>
                <div className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-all duration-150 group",
                  active
                    ? "bg-gradient-to-r from-cyan-500/15 to-purple-600/10 text-primary border border-primary/20"
                    : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                )}>
                  <Icon className={cn(
                    "w-4 h-4 transition-colors",
                    active ? "text-primary" : "text-muted-foreground group-hover:text-sidebar-foreground"
                  )} />
                  {label}
                  {active && <ChevronRight className="w-3 h-3 ml-auto text-primary/60" />}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Language switcher + Logout */}
        <div className="px-3 py-4 border-t border-sidebar-border space-y-2">
          <div className="flex items-center gap-2 px-3 py-1.5">
            <Globe className="w-4 h-4 text-muted-foreground shrink-0" />
            <span className="text-xs text-muted-foreground flex-1">Language</span>
            <div className="flex rounded-md overflow-hidden border border-border/60 text-[11px] font-medium">
              <button
                onClick={() => setLanguage("en")}
                className={cn(
                  "px-2 py-1 transition-colors",
                  language === "en"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                )}
              >
                EN
              </button>
              <button
                onClick={() => setLanguage("sq")}
                className={cn(
                  "px-2 py-1 transition-colors",
                  language === "sq"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                )}
              >
                SQ
              </button>
            </div>
          </div>

          <Button
            variant="ghost"
            className="w-full justify-start gap-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10 text-sm font-medium"
            onClick={logout}
          >
            <LogOut className="w-4 h-4" />
            {t("Sign out")}
          </Button>
        </div>
      </aside>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile menu button */}
      <button
        className="fixed top-4 left-4 z-40 md:hidden p-2 rounded-lg bg-card border border-border text-foreground"
        onClick={() => setMobileOpen(true)}
      >
        <Menu className="w-4 h-4" />
      </button>

      {/* Main content */}
      <main className="flex-1 overflow-hidden min-w-0">
        {children}
      </main>
    </div>
  );
}
