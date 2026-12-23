"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Boxes,
  ClipboardCheck,
  Eye,
  LayoutDashboard,
  Lock,
  Menu,
  Package,
  ShoppingBag,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/format";
import { BreadcrumbItem, Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Badge } from "@/components/ui/Badge";

const DEMO_NAV = [
  { label: "Dasbor Demo", href: "/demo", icon: LayoutDashboard },
  { label: "Produk", href: "/demo/products", icon: Package },
  { label: "Persediaan", href: "/demo/inventory", icon: Boxes },
  { label: "Pesanan", href: "/demo/orders", icon: ShoppingBag },
  { label: "Pengambilan Barang", href: "/demo/pickups", icon: ClipboardCheck },
  { label: "Laporan", href: "/demo/reports", icon: BarChart3 },
];

interface DemoShellProps {
  title: string;
  subtitle?: string;
  breadcrumbs: BreadcrumbItem[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function DemoShell({
  title,
  subtitle,
  breadcrumbs,
  actions,
  children,
}: DemoShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderSidebar = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#24364B] text-white border-r border-[#1E2E40]">
      <div className="flex h-14 items-center justify-between border-b border-[#34495E] px-4">
        <Link
          href="/demo"
          onClick={isMobile ? () => setMobileOpen(false) : undefined}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#4B8B70] text-sm font-bold text-white">
            N
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-white truncate">
              nurdia.co
            </div>
            <div className="text-[11px] text-[#B8C4D0] truncate">
              Demo Mode (Read-Only)
            </div>
          </div>
        </Link>

        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu demo"
            className="rounded-md p-1.5 text-[#CBD5E0] hover:bg-[#34495E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        <div>
          <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9FB0C2]">
            Eksplorasi Demo
          </p>
          <ul className="space-y-1">
            {DEMO_NAV.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/demo"
                  ? pathname === "/demo"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={isMobile ? () => setMobileOpen(false) : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-[#4B8B70] text-white"
                        : "text-[#DCE4EC] hover:bg-[#34495E] hover:text-white"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-white" : "text-[#B8C4D0]"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      <div className="border-t border-[#34495E] p-3 space-y-2">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[#DCE4EC] hover:bg-[#34495E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Halaman Portofolio
        </Link>
        <Link
          href="/login"
          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-[#DCE4EC] hover:bg-[#34495E]"
        >
          <Lock className="h-3.5 w-3.5" />
          Masuk Internal
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-[#F3F5F7] text-[#293442]">
      <aside className="hidden lg:block w-[244px] shrink-0">
        <div className="sticky top-0 h-screen">{renderSidebar(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#182433]/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-64 max-w-[82vw]">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Persistent Read-Only Banner */}
        <div className="border-b border-[#F3DFB4] bg-[#FDF6E9] px-4 py-2 text-xs text-[#8A5D0C]">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span>DEMO MODE — READ ONLY</span>
            </div>
            <p className="text-[11px] sm:text-xs">
              Data simulasi untuk keperluan demonstrasi. Tidak terhubung dengan
              operasional sebenarnya.
            </p>
          </div>
        </div>

        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#E9EDF1] bg-white px-4 lg:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu demo"
              className="rounded-md border border-[#DDE2E8] p-1.5 text-[#293442] hover:bg-[#F8F9FA] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-[#24364B] lg:hidden truncate">
              nurdia.co
            </span>
            <p className="hidden md:block text-xs text-[#6B7785] truncate">
              Nurdia.co — Portfolio Project (Tampilan Demonstrasi)
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge tone="warning">DEMO MODE — READ ONLY</Badge>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6">
          <div className="mx-auto max-w-7xl space-y-5">
            <div className="space-y-2">
              <Breadcrumbs items={breadcrumbs} />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <h1 className="text-xl font-semibold tracking-tight text-[#293442]">
                    {title}
                  </h1>
                  {subtitle && (
                    <p className="mt-0.5 text-sm text-[#6B7785]">{subtitle}</p>
                  )}
                </div>
                {actions && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {actions}
                  </div>
                )}
              </div>
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
