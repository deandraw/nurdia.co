"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  History,
  LayoutDashboard,
  MapPin,
  Package,
  Settings,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/format";
import { useAppStore } from "@/lib/store/AppStoreContext";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const { activeAccountId, orders, transfers } = useAppStore();

  const pendingPickupsCount = orders.filter(
    (o) =>
      o.status === "pending" ||
      o.status === "processing" ||
      o.status === "ready_for_pickup"
  ).length;
  const inTransitCount = transfers.filter(
    (t) => t.status === "in_transit"
  ).length;

  const nabilaGroups: { title: string; items: NavItem[] }[] = [
    {
      title: "Utama",
      items: [
        { label: "Dasbor", href: "/dashboard", icon: LayoutDashboard },
        { label: "Produk", href: "/products", icon: Package },
        { label: "Persediaan", href: "/inventory", icon: Boxes },
        { label: "Pesanan", href: "/orders", icon: ShoppingBag },
        { label: "Pelanggan", href: "/customers", icon: Users },
        {
          label: "Pengambilan Barang",
          href: "/pickups",
          icon: ClipboardCheck,
          badge: pendingPickupsCount > 0 ? pendingPickupsCount : undefined,
        },
      ],
    },
    {
      title: "Logistik & Manajemen",
      items: [
        { label: "Lokasi", href: "/locations", icon: MapPin },
        {
          label: "Transfer Stok",
          href: "/transfers",
          icon: ArrowLeftRight,
          badge: inTransitCount > 0 ? inTransitCount : undefined,
        },
        { label: "Riwayat Stok", href: "/stock-history", icon: History },
        { label: "Laporan", href: "/reports", icon: BarChart3 },
        { label: "Pengaturan", href: "/settings", icon: Settings },
      ],
    },
  ];

  const dindinGroups: { title: string; items: NavItem[] }[] = [
    {
      title: "Operasional Keluarga",
      items: [
        { label: "Dasbor", href: "/dashboard", icon: LayoutDashboard },
        { label: "Daftar Pesanan", href: "/orders", icon: ShoppingBag },
        {
          label: "Pengambilan Barang",
          href: "/pickups",
          icon: ClipboardCheck,
          badge: pendingPickupsCount > 0 ? pendingPickupsCount : undefined,
        },
        { label: "Persediaan", href: "/inventory", icon: Boxes },
        { label: "Riwayat Aktivitas", href: "/stock-history", icon: History },
      ],
    },
  ];

  const navGroups =
    activeAccountId === "dindin_fam" ? dindinGroups : nabilaGroups;

  const renderContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#24364B] text-white border-r border-[#1E2E40]">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-[#34495E] px-4">
        <Link
          href="/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex items-center gap-2.5 min-w-0"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#4B8B70] text-sm font-bold text-white">
            N
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="text-sm font-semibold tracking-tight text-white truncate">
                nurdia.co
              </div>
              <div className="text-[11px] text-[#B8C4D0] truncate">
                Reseller System
              </div>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="rounded-md p-1.5 text-[#CBD5E0] hover:bg-[#34495E] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className="hidden lg:flex rounded-md p-1 text-[#CBD5E0] hover:bg-[#34495E] hover:text-white cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.title}>
            {(!collapsed || isMobile) && (
              <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9FB0C2]">
                {group.title}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={isMobile ? onCloseMobile : undefined}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={cn(
                        "flex items-center justify-between rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-[#4B8B70] text-white"
                          : "text-[#DCE4EC] hover:bg-[#34495E] hover:text-white",
                        collapsed && !isMobile && "justify-center px-2"
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active ? "text-white" : "text-[#B8C4D0]"
                          )}
                        />
                        {(!collapsed || isMobile) && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </span>
                      {(!collapsed || isMobile) &&
                        typeof item.badge === "number" && (
                          <span
                            className={cn(
                              "ml-2 rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none",
                              active
                                ? "bg-white text-[#24364B]"
                                : "bg-[#34495E] text-white"
                            )}
                          >
                            {item.badge}
                          </span>
                        )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer note */}
      {(!collapsed || isMobile) && (
        <div className="border-t border-[#34495E] px-4 py-3">
          <p className="text-[11px] font-medium text-white">
            Bandung Kota & Majalaya
          </p>
          <p className="text-[11px] text-[#9FB0C2]">
            Simulasi UI • State Lokal
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-150",
          collapsed ? "w-16" : "w-[244px]"
        )}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#182433]/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-64 max-w-[82vw]">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
}
