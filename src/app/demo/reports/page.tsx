"use client";

import React from "react";
import {
  ArrowLeftRight,
  Boxes,
  ClipboardCheck,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { DemoShell } from "@/components/demo/DemoShell";
import { StatCard } from "@/components/ui/StatCard";
import { Badge } from "@/components/ui/Badge";
import {
  LocationBadge,
  OrderStatusBadge,
  TransferStatusBadge,
} from "@/components/domain/StatusBadges";
import {
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_TRANSFERS,
} from "@/lib/demo/data";
import { ORDER_SOURCES, OrderStatus } from "@/lib/types";
import { formatIDR } from "@/lib/utils/format";

const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "processing",
  "ready_for_pickup",
  "completed",
];

export default function DemoReportsPage() {
  const completedOrders = DEMO_ORDERS.filter((o) => o.status === "completed");
  const activeOrders = DEMO_ORDERS.filter(
    (o) => o.status !== "completed" && o.status !== "cancelled"
  );

  const completedTotal = completedOrders.reduce((s, o) => s + o.totalAmount, 0);
  const activeTotal = activeOrders.reduce((s, o) => s + o.totalAmount, 0);

  const retailStockValue = DEMO_PRODUCTS.reduce((sum, p) => {
    const qty = p.stock.bandung_kota.physical + p.stock.majalaya.physical;
    return sum + qty * p.sellingPrice;
  }, 0);

  const locationSummary = (["bandung_kota", "majalaya"] as const).map(
    (loc) => {
      const physical = DEMO_PRODUCTS.reduce(
        (s, p) => s + p.stock[loc].physical,
        0
      );
      const reserved = DEMO_PRODUCTS.reduce(
        (s, p) => s + p.stock[loc].reserved,
        0
      );
      const available = DEMO_PRODUCTS.reduce(
        (s, p) => s + Math.max(0, p.stock[loc].physical - p.stock[loc].reserved),
        0
      );
      const count = DEMO_ORDERS.filter((o) => o.pickupLocation === loc).length;
      return {
        loc,
        name: loc === "bandung_kota" ? "Bandung Kota" : "Majalaya",
        physical,
        reserved,
        available,
        count,
      };
    }
  );

  // Aggregate product sales distribution across all simulated orders (using sellingPrice only)
  const productSalesMap = new Map<
    string,
    { name: string; variant: string; qty: number; revenue: number }
  >();
  DEMO_ORDERS.forEach((order) => {
    order.items.forEach((item) => {
      const prev = productSalesMap.get(item.productId);
      const lineTotal = item.quantity * item.unitPrice;
      if (prev) {
        prev.qty += item.quantity;
        prev.revenue += lineTotal;
      } else {
        productSalesMap.set(item.productId, {
          name: item.productName,
          variant: item.variant,
          qty: item.quantity,
          revenue: lineTotal,
        });
      }
    });
  });
  const productSales = Array.from(productSalesMap.values()).sort(
    (a, b) => b.revenue - a.revenue
  );

  return (
    <DemoShell
      title="Laporan Demo"
      subtitle="Ringkasan statistik simulasi (hanya nilai jual, tanpa biaya modal)"
      breadcrumbs={[{ label: "Demo", href: "/demo" }, { label: "Laporan" }]}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Penjualan Selesai (Simulasi)"
          value={formatIDR(completedTotal)}
          helper={`${completedOrders.length} pesanan selesai`}
          tone="success"
          icon={<TrendingUp className="h-4 w-4" />}
        />
        <StatCard
          label="Pesanan Berjalan"
          value={activeOrders.length}
          helper={`Nilai: ${formatIDR(activeTotal)}`}
          tone="warning"
          icon={<ShoppingBag className="h-4 w-4" />}
        />
        <StatCard
          label="Estimasi Nilai Jual Stok"
          value={formatIDR(retailStockValue)}
          helper={`${DEMO_PRODUCTS.length} produk simulasi`}
          icon={<Boxes className="h-4 w-4" />}
        />
        <StatCard
          label="Siap Diambil"
          value={
            DEMO_ORDERS.filter((o) => o.status === "ready_for_pickup").length
          }
          helper="Antrean demo"
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#293442] border-b border-[#DDE2E8] pb-3">
            Perbandingan Lokasi (Simulasi)
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DDE2E8] bg-[#F8F9FA] text-xs font-semibold uppercase text-[#6B7785]">
                  <th className="px-4 py-2.5">Lokasi</th>
                  <th className="px-4 py-2.5">Fisik</th>
                  <th className="px-4 py-2.5">Dipesan</th>
                  <th className="px-4 py-2.5">Tersedia</th>
                  <th className="px-4 py-2.5">Pesanan</th>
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
                    <td className="px-4 py-3">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#293442] border-b border-[#DDE2E8] pb-3">
            Sumber Pesanan (Simulasi)
          </h2>
          <div className="mt-4 space-y-2.5">
            {ORDER_SOURCES.map((source) => {
              const list = DEMO_ORDERS.filter((o) => o.source === source);
              const total = list.reduce((s, o) => s + o.totalAmount, 0);
              return (
                <div
                  key={source}
                  className="flex items-center justify-between rounded-md border border-[#DDE2E8] bg-[#F8F9FA] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Badge tone="neutral">{source}</Badge>
                    <span className="text-[#6B7785]">{list.length} pesanan</span>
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#293442] border-b border-[#DDE2E8] pb-3">
            Distribusi Status Pesanan (Simulasi)
          </h2>
          <div className="mt-4 space-y-2.5">
            {ORDER_STATUSES.map((status) => {
              const list = DEMO_ORDERS.filter((o) => o.status === status);
              const total = list.reduce((s, o) => s + o.totalAmount, 0);
              return (
                <div
                  key={status}
                  className="flex items-center justify-between rounded-md border border-[#DDE2E8] bg-[#F8F9FA] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <OrderStatusBadge status={status} />
                    <span className="text-[#6B7785]">{list.length} pesanan</span>
                  </div>
                  <span className="font-semibold text-[#293442]">
                    {formatIDR(total)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <h2 className="text-sm font-semibold text-[#293442] border-b border-[#DDE2E8] pb-3">
            Distribusi Penjualan Produk (Simulasi)
          </h2>
          <div className="mt-4 space-y-2.5">
            {productSales.map((p) => (
              <div
                key={`${p.name}-${p.variant}`}
                className="flex items-center justify-between rounded-md border border-[#DDE2E8] bg-[#F8F9FA] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#293442] truncate">
                    {p.name} <span className="text-[#6B7785]">({p.variant})</span>
                  </p>
                  <p className="text-[11px] text-[#6B7785]">{p.qty} unit dipesan</p>
                </div>
                <span className="font-semibold text-[#4B8B70] whitespace-nowrap">
                  {formatIDR(p.revenue)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
        <div className="flex items-center justify-between border-b border-[#DDE2E8] pb-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-[#4B8B70]" />
            <h2 className="text-sm font-semibold text-[#293442]">
              Ringkasan Transfer Stok (Simulasi)
            </h2>
          </div>
          <Badge tone="neutral">{DEMO_TRANSFERS.length} transfer</Badge>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {DEMO_TRANSFERS.map((trf) => (
            <div
              key={trf.id}
              className="flex items-center justify-between gap-3 rounded-md border border-[#E9EDF1] bg-[#F8F9FA] px-3 py-2.5 text-xs"
            >
              <div className="space-y-1 min-w-0">
                <p className="font-semibold text-[#24364B]">{trf.transferCode}</p>
                <div className="flex items-center gap-1.5">
                  <LocationBadge location={trf.sourceLocation} />
                  <span className="text-[#929CA7]">→</span>
                  <LocationBadge location={trf.destinationLocation} />
                </div>
              </div>
              <TransferStatusBadge status={trf.status} />
            </div>
          ))}
        </div>
      </section>
    </DemoShell>
  );
}
