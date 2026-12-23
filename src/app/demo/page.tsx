"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  Boxes,
  ClipboardCheck,
  Package,
  ShoppingBag,
  Users,
} from "lucide-react";
import { DemoShell } from "@/components/demo/DemoShell";
import { StatCard } from "@/components/ui/StatCard";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Badge } from "@/components/ui/Badge";
import {
  LocationBadge,
  MovementTypeBadge,
  OrderStatusBadge,
  TransferStatusBadge,
} from "@/components/domain/StatusBadges";
import { ProductImage } from "@/components/domain/ProductImage";
import {
  DEMO_CUSTOMERS,
  DEMO_MOVEMENTS,
  DEMO_ORDERS,
  DEMO_PRODUCTS,
  DEMO_TRANSFERS,
} from "@/lib/demo/data";
import { LOCATIONS, LocationFilter, OrderStatus } from "@/lib/types";
import { formatDateTime, formatIDR } from "@/lib/utils/format";

const STATUS_SUMMARY_ORDER: { status: OrderStatus; label: string }[] = [
  { status: "pending", label: "Menunggu" },
  { status: "processing", label: "Diproses" },
  { status: "ready_for_pickup", label: "Siap Diambil" },
  { status: "completed", label: "Selesai" },
];

export default function DemoDashboardPage() {
  const [locationFilter, setLocationFilter] = useState<LocationFilter>("all");

  const stockTotals = DEMO_PRODUCTS.reduce(
    (acc, p) => {
      const locs =
        locationFilter === "all"
          ? (["bandung_kota", "majalaya"] as const)
          : ([locationFilter] as const);
      locs.forEach((l) => {
        acc.physical += p.stock[l].physical;
        acc.reserved += p.stock[l].reserved;
        acc.available += Math.max(0, p.stock[l].physical - p.stock[l].reserved);
      });
      return acc;
    },
    { physical: 0, reserved: 0, available: 0 }
  );

  const filteredOrders =
    locationFilter === "all"
      ? DEMO_ORDERS
      : DEMO_ORDERS.filter((o) => o.pickupLocation === locationFilter);

  const filteredCustomers =
    locationFilter === "all"
      ? DEMO_CUSTOMERS
      : DEMO_CUSTOMERS.filter((c) => c.preferredLocation === locationFilter);

  const pendingPickups = filteredOrders.filter(
    (o) =>
      o.status === "pending" ||
      o.status === "processing" ||
      o.status === "ready_for_pickup"
  );

  const filteredMovements =
    locationFilter === "all"
      ? DEMO_MOVEMENTS
      : DEMO_MOVEMENTS.filter((m) => m.location === locationFilter);

  const filteredTransfers =
    locationFilter === "all"
      ? DEMO_TRANSFERS
      : DEMO_TRANSFERS.filter(
          (t) =>
            t.sourceLocation === locationFilter ||
            t.destinationLocation === locationFilter
        );

  return (
    <DemoShell
      title="Dasbor Demo"
      subtitle={`Ringkasan simulasi untuk ${
        locationFilter === "all"
          ? "Bandung Kota & Majalaya"
          : LOCATIONS[locationFilter].name
      }`}
      breadcrumbs={[{ label: "Demo", href: "/demo" }, { label: "Dasbor" }]}
      actions={
        <FilterDropdown
          label="Lokasi"
          value={locationFilter}
          onChange={(v) => setLocationFilter(v as LocationFilter)}
          options={[
            { label: "Semua Lokasi", value: "all" },
            { label: "Bandung Kota", value: "bandung_kota" },
            { label: "Majalaya", value: "majalaya" },
          ]}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Produk Aktif"
          value={DEMO_PRODUCTS.length}
          helper={`${stockTotals.available} unit tersedia`}
          icon={<Package className="h-4 w-4" />}
        />
        <StatCard
          label="Pelanggan Simulasi"
          value={filteredCustomers.length}
          helper="Data fiktif demo"
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label="Total Pesanan"
          value={filteredOrders.length}
          helper={`${pendingPickups.length} perlu diproses/ambil`}
          tone="warning"
          icon={<ShoppingBag className="h-4 w-4" />}
        />
        <StatCard
          label="Stok Fisik"
          value={stockTotals.physical}
          helper={`${stockTotals.reserved} dipesan • ${stockTotals.available} tersedia`}
          tone="success"
          icon={<Boxes className="h-4 w-4" />}
        />
      </div>

      {/* Orders by Status */}
      <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9EDF1] pb-3">
          <h2 className="text-sm font-semibold text-[#293442]">
            Ringkasan Status Pesanan (Simulasi)
          </h2>
          <Link
            href="/demo/pickups"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#4B8B70] hover:underline"
          >
            Lihat Antrean Pengambilan <ClipboardCheck className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATUS_SUMMARY_ORDER.map(({ status, label }) => {
            const count = filteredOrders.filter((o) => o.status === status).length;
            return (
              <div
                key={status}
                className="flex items-center justify-between rounded-md border border-[#E9EDF1] bg-[#F8F9FA] px-3 py-2.5"
              >
                <span className="text-xs font-medium text-[#6B7785]">{label}</span>
                <span className="text-base font-semibold text-[#24364B]">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <div className="flex items-center justify-between border-b border-[#E9EDF1] pb-3">
            <h2 className="text-sm font-semibold text-[#293442]">
              Pesanan Simulasi Terbaru
            </h2>
            <Link
              href="/demo/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#4B8B70] hover:underline"
            >
              Lihat semua <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-3 divide-y divide-[#E9EDF1]">
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#293442]">
                      {order.orderCode}
                    </span>
                    <LocationBadge location={order.pickupLocation} />
                  </div>
                  <p className="mt-0.5 text-xs text-[#6B7785] truncate">
                    {order.customerAlias} • {order.source} •{" "}
                    {formatIDR(order.totalAmount)}
                  </p>
                </div>
                <OrderStatusBadge status={order.status} />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <div className="flex items-center justify-between border-b border-[#E9EDF1] pb-3">
            <h2 className="text-sm font-semibold text-[#293442]">
              Aktivitas Stok Simulasi
            </h2>
            <Badge tone="neutral">Read-Only</Badge>
          </div>
          <div className="mt-3 divide-y divide-[#E9EDF1]">
            {filteredMovements.map((mov) => (
              <div
                key={mov.id}
                className="flex items-start justify-between gap-3 py-2.5"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <ProductImage
                    src={mov.imageUrl}
                    alt={mov.productName}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <MovementTypeBadge type={mov.movementType} />
                      <span className="text-xs font-medium text-[#293442] truncate">
                        {mov.productName}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#6B7785]">
                      {LOCATIONS[mov.location].name} • {formatDateTime(mov.date)}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap ${
                    mov.quantityDelta >= 0
                      ? "text-[#27845D]"
                      : "text-[#D9534F]"
                  }`}
                >
                  {mov.quantityDelta >= 0
                    ? `+${mov.quantityDelta}`
                    : mov.quantityDelta}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Simulated Stock Transfers */}
      <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
        <div className="flex items-center justify-between border-b border-[#E9EDF1] pb-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-[#4B8B70]" />
            <h2 className="text-sm font-semibold text-[#293442]">
              Contoh Transfer Stok Antar Lokasi (Simulasi)
            </h2>
          </div>
          <Badge tone="neutral">Hanya-Baca</Badge>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredTransfers.map((trf) => (
            <div
              key={trf.id}
              className="rounded-md border border-[#E9EDF1] bg-[#F8F9FA] p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#24364B]">
                  {trf.transferCode}
                </span>
                <TransferStatusBadge status={trf.status} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#293442]">
                <LocationBadge location={trf.sourceLocation} />
                <span className="text-[#929CA7]">→</span>
                <LocationBadge location={trf.destinationLocation} />
              </div>
              <p className="text-xs text-[#6B7785]">
                {trf.items
                  .map((i) => `${i.quantity}x ${i.productName} (${i.variant})`)
                  .join(", ")}
              </p>
              <p className="text-[11px] text-[#929CA7]">
                {formatDateTime(trf.createdAt)} • {trf.notes}
              </p>
            </div>
          ))}
        </div>
      </section>
    </DemoShell>
  );
}
