"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Brain,
  LibraryBig,
  NotebookTabs,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "阅读台", icon: LibraryBig },
  { href: "/vocabulary", label: "生词本", icon: NotebookTabs },
  { href: "/review", label: "复习", icon: Brain },
  { href: "/stats", label: "足迹", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="app-frame">
      <aside className="side-nav">
        <Link className="brand" href="/" aria-label="Folio 首页">
          <span className="brand-mark">
            <BookOpen size={20} strokeWidth={1.8} />
          </span>
          <span>
            <strong>folio.</strong>
            <small>读有所思</small>
          </span>
        </Link>

        <nav className="side-nav-links" aria-label="主要导航">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                className={cn("nav-link", active && "is-active")}
                href={item.href}
                key={item.href}
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

      </aside>

      <main className="app-main">{children}</main>

      <nav className="mobile-nav" aria-label="移动端导航">
        {NAV_ITEMS.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              className={cn("mobile-nav-link", active && "is-active")}
              href={item.href}
              key={item.href}
            >
              <Icon size={20} strokeWidth={1.8} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
