"use client";

import React, { useMemo, useState } from "react";
import {
  Boxes,
  ClipboardCheck,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatCard } from "@/components/ui/StatCard";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Badge } from "@/components/ui/Badge";
import { ProductImage } from "@/components/domain/ProductImage";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { ORDER_SOURCES, OrderStatus } from "@/lib/types";
import { formatIDR } from "@/lib/utils/format";
import { getAvailableStock } from "@/lib/utils/inventory";

export default function ReportsPage() {
  const { products, orders } = useAppStore();
  const [period, setPeriod] = useState("all");

  const periodOrders = useMemo(() => {
    if (period === "today") {
      return orders.filter((o) => o.createdAt.startsWith("2026-12-22"));
    }
    if (period === "7d") {
      return orders.filter((o) => o.createdAt >= "2026-12-15");
    }
    return orders;
  }, [orders, period]);

  const completedOrders = periodOrders.filter((o) => o.status === "completed");
  const activeOrders = periodOrders.filter(
    (o) =>
      o.status === "pending" ||
      o.status === "processing" ||
      o.status === "ready_for_pickup"
  );

  const realizedRevenue = completedOrders.reduce(
    (sum, o) => sum + o.totalAmount,
    0
  );
  const pipelineRevenue = activeOrders.reduce(
    (sum, o) => sum + o.totalAmount,
    0
  );

  const totalInventoryCost = products.reduce((sum, p) => {
    const qty = p.stock.bandung_kota.physical + p.stock.majalaya.physical;
    return sum + qty * p.costPrice;
  }, 0);

  const totalRetailValue = products.reduce((sum, p) => {
    const qty = p.stock.bandung_kota.physical + p.stock.majalaya.physical;
    return sum + qty * p.sellingPrice;
  }, 0);

  // Produk Terlaris
  const topProducts = useMemo(() => {
    const map = new Map<
      string,
      {
        productId: string;
        name: string;
        variant: string;
        imageUrl: string | null;
        qty: number;
        revenue: number;
      }
    >();
    periodOrders
      .filter((o) => o.status !== "cancelled")
      .forEach((o) => {
        o.items.forEach((item) => {
          const existing = map.get(item.productId);
          if (existing) {
            existing.qty += item.quantity;
            existing.revenue += item.quantity * item.unitPrice;
          } else {
            map.set(item.productId, {
              productId: item.productId,
              name: item.productName,
              variant: item.variant,
              imageUrl: item.imageUrl,
              qty: item.quantity,
              revenue: item.quantity * item.unitPrice,
            });
          }
        });
      });
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [periodOrders]);

  const statusBreakdown: { status: OrderStatus; label: string; count: number }[] =
    [
      {
        status: "pending",
        label: "Menunggu",
        count: periodOrders.filter((o) => o.status === "pending").length,
      },
      {
        status: "processing",
        label: "Diproses",
        count: periodOrders.filter((o) => o.status === "processing").length,
      },
      {
        status: "ready_for_pickup",
        label: "Siap Diambil",
        count: periodOrders.filter((o) => o.status === "ready_for_pickup")
          .length,
      },
      {
        status: "completed",
        label: "Selesai",
        count: completedOrders.length,
      },
      {
        status: "cancelled",
        label: "Dibatalkan",
        count: periodOrders.filter((o) => o.status === "cancelled").length,
      },
    ];

  const locationSummary = (["bandung_kota", "majalaya"] as const).map(
    (loc) => {
      const physical = products.reduce(
        (s, p) => s + p.stock[loc].physical,
        0
      );
      const reserved = products.reduce(
        (s, p) => s + p.stock[loc].reserved,
        0
      );
      const available = products.reduce(
        (s, p) => s + getAvailableStock(p.stock[loc]),
        0
      );
      const locOrders = periodOrders.filter((o) => o.pickupLocation === loc);
      const locRevenue = locOrders
        .filter((o) => o.status !== "cancelled")
        .reduce((s, o) => s + o.totalAmount, 0);

      return {
        loc,
        name: loc === "bandung_kota" ? "Bandung Kota" : "Majalaya",
        physical,
        reserved,
        available,
        orderCount: locOrders.length,
        revenue: locRevenue,
      };
    }
  );

  return (
    <AppShell
      title="Laporan"
      subtitle="Ringkasan penjualan, produk terlaris, nilai persediaan, dan perbandingan lokasi"
      breadcrumbs={[{ label: "Laporan" }]}
      actions={
        <FilterDropdown
          label="Periode"
          value={period}
          onChange={setPeriod}
          options={[
            { label: "Semua Periode", value: "all" },
            { label: "Hari Ini", value: "today" },
            { label: "7 Hari Terakhir", value: "7d" },
          ]}
        />
      }
    >
      {/* Ringkasan KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Penjualan Selesai"
          value={formatIDR(realizedRevenue)}
          helper={`${completedOrders.length} pesanan selesai`}
          tone="success"
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <StatCard
          label="Total Pesanan Aktif"
          value={periodOrders.length}
          helper={`Nilai berjalan: ${formatIDR(pipelineRevenue)}`}
          tone="warning"
          icon={<ShoppingBag className="h-4 w-4" />}
        />
        <StatCard
          label="Nilai Persediaan (Modal)"
          value={formatIDR(totalInventoryCost)}
          helper={`Estimasi jual: ${formatIDR(totalRetailValue)}`}
          icon={<Boxes className="h-4 w-4" />}
        />
        <StatCard
          label="Pesanan Siap / Proses"
          value={activeOrders.length}
          helper="Menunggu pengambilan pelanggan"
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
      </div>

      {/* Distribusi Stok per Lokasi */}
      <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
        <h2 className="text-sm font-semibold text-[#293442] border-b border-[#DDE2E8] pb-3">
          Distribusi Stok & Pesanan per Lokasi
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#DDE2E8] bg-[#F8F9FA] text-xs font-semibold uppercase text-[#6B7785]">
                <th className="px-4 py-2.5">Lokasi</th>
                <th className="px-4 py-2.5">Stok Fisik</th>
                <th className="px-4 py-2.5">Dipesan</th>
                <th className="px-4 py-2.5">Tersedia</th>
                <th className="px-4 py-2.5">Total Pesanan</th>
                <th className="px-4 py-2.5">Nilai Pesanan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE2E8]">
              {locationSummary.map((row) => (
                <tr key={row.loc}>
                  <td className="px-4 py-3 font-semibold text-[#293442]">
                    {row.name}
                  </td>
                  <td className="px-4 py-3">{row.physical}</td>
                  <td className="px-4 py-3 text-[#D99A27] font-medium">
                    {row.reserved}
                  </td>
                  <td className="px-4 py-3 text-[#27845D] font-semibold">
                    {row.available}
                  </td>
                  <td className="px-4 py-3">{row.orderCount}</td>
                  <td className="px-4 py-3 font-semibold text-[#293442]">
                    {formatIDR(row.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Produk Terlaris + Status Pesanan + Sumber Pesanan */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#293442] border-b border-[#DDE2E8] pb-3">
            Produk Terlaris
          </h2>
          <div className="mt-3 space-y-2.5">
            {topProducts.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B7785]">
                Belum ada data penjualan pada periode ini.
              </p>
            ) : (
              topProducts.map((tp) => (
                <div
                  key={tp.productId}
                  className="flex items-center justify-between gap-2.5 rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ProductImage
                      src={tp.imageUrl}
                      alt={tp.name}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-[#293442] truncate">
                        {tp.name}
                      </p>
                      <p className="text-[11px] text-[#6B7785]">
                        {tp.qty} unit terjual
                      </p>
                    </div>
                  </div>
                  <span className="font-semibold text-[#4B8B70] whitespace-nowrap">
                    {formatIDR(tp.revenue)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#293442] border-b border-[#DDE2E8] pb-3">
            Status Pesanan
          </h2>
          <div className="mt-4 space-y-3">
            {statusBreakdown.map((item) => {
              const pct = periodOrders.length
                ? Math.round((item.count / periodOrders.length) * 100)
                : 0;
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#293442]">
                      {item.label}
                    </span>
                    <span className="text-[#6B7785]">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#E9EDF1] overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-[#4B8B70]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#293442] border-b border-[#DDE2E8] pb-3">
            Sumber Pesanan
          </h2>
          <div className="mt-4 space-y-2.5">
            {ORDER_SOURCES.map((source) => {
              const list = periodOrders.filter((o) => o.source === source);
              const total = list.reduce((s, o) => s + o.totalAmount, 0);
              return (
                <div
                  key={source}
                  className="flex items-center justify-between rounded-md border border-[#DDE2E8] bg-[#F8F9FA] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{source}</Badge>
                    <span className="text-[#6B7785]">
                      {list.length} pesanan
                    </span>
                  </div>
                  <span className="font-semibold text-[#293442]">
                    {formatIDR(total)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
