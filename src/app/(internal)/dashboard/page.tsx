"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Package,
  PackageCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { StatCard } from "@/components/ui/StatCard";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  LocationBadge,
  MovementTypeBadge,
  OrderStatusBadge,
} from "@/components/domain/StatusBadges";
import { ProductImage } from "@/components/domain/ProductImage";
import { useToast } from "@/components/ui/Toast";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { getOperationalLocation } from "@/lib/auth/permissions";
import { LOCATIONS, LocationFilter } from "@/lib/types";
import { formatDateTime, formatIDR } from "@/lib/utils/format";
import {
  getAvailableStock,
  getProductStockForFilter,
  isLowStock,
} from "@/lib/utils/inventory";

export default function DashboardPage() {
  const {
    activeAccountId,
    locationFilter,
    setLocationFilter,
    products,
    orders,
    transfers,
    stockMovements,
    receiveTransfer,
  } = useAppStore();
  const { showToast } = useToast();

  const isDindin = activeAccountId === "dindin_fam";
  const opLocation = getOperationalLocation(activeAccountId) || "majalaya";

  if (isDindin) {
    const perluDisiapkan = orders.filter(
      (o) =>
        o.pickupLocation === opLocation &&
        (o.status === "pending" || o.status === "processing")
    );
    const siapDiambil = orders.filter(
      (o) =>
        o.pickupLocation === opLocation && o.status === "ready_for_pickup"
    );
    const sudahDiambil = orders.filter(
      (o) => o.pickupLocation === opLocation && o.status === "completed"
    );
    const transferMasuk = transfers.filter(
      (t) =>
        t.destinationLocation === opLocation && t.status === "in_transit"
    );

    const opTotals = products.reduce(
      (acc, p) => {
        const s = p.stock[opLocation];
        acc.physical += s.physical;
        acc.reserved += s.reserved;
        acc.available += getAvailableStock(s);
        return acc;
      },
      { physical: 0, reserved: 0, available: 0 }
    );

    const pickupActivities = stockMovements.filter(
      (m) =>
        m.location === opLocation &&
        (m.movementType === "order_picked_up" ||
          m.movementType === "transfer_in")
    );

    return (
      <AppShell
        title="Dasbor Operasional"
        subtitle={`Ringkasan persiapan barang & pengambilan pesanan di ${LOCATIONS[opLocation].name}`}
        breadcrumbs={[{ label: "Dasbor" }]}
        actions={
          <Link href="/pickups">
            <Button>
              <ClipboardCheck className="h-4 w-4" />
              Buka Pengambilan Barang
            </Button>
          </Link>
        }
      >
        {/* KPI Operasional */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Pesanan Perlu Disiapkan"
            value={perluDisiapkan.length}
            helper="Menunggu & sedang diproses"
            tone={perluDisiapkan.length > 0 ? "warning" : "default"}
            icon={<Clock className="h-4 w-4" />}
          />
          <StatCard
            label="Pesanan Siap Diambil"
            value={siapDiambil.length}
            helper={`Siap diserahkan di ${LOCATIONS[opLocation].shortName}`}
            tone="default"
            icon={<ClipboardCheck className="h-4 w-4" />}
          />
          <StatCard
            label="Pesanan Sudah Diambil"
            value={sudahDiambil.length}
            helper="Selesai diserahkan"
            tone="success"
            icon={<PackageCheck className="h-4 w-4" />}
          />
          <StatCard
            label="Transfer Perlu Diterima"
            value={transferMasuk.length}
            helper={`Tujuan ${LOCATIONS[opLocation].name}`}
            tone={transferMasuk.length > 0 ? "warning" : "default"}
            icon={<Truck className="h-4 w-4" />}
          />
        </div>

        {/* Transfer Masuk + Ringkasan Stok Lokasi Operasional */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
            <div className="flex items-center justify-between border-b border-[#DDE2E8] pb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#293442]">
                  Transfer Stok Perlu Diterima
                </h2>
                <p className="text-xs text-[#6B7785]">
                  Konfirmasi jika barang kiriman sudah tiba di{" "}
                  {LOCATIONS[opLocation].name}
                </p>
              </div>
              <Badge tone={transferMasuk.length > 0 ? "warning" : "success"}>
                {transferMasuk.length} kiriman
              </Badge>
            </div>

            <div className="mt-3 space-y-3">
              {transferMasuk.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6B7785]">
                  Tidak ada kiriman transfer yang sedang dalam perjalanan.
                </p>
              ) : (
                transferMasuk.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#293442]">
                          {t.transferCode}
                        </p>
                        <p className="text-[11px] text-[#6B7785]">
                          Dari {LOCATIONS[t.sourceLocation].name} •{" "}
                          {formatDateTime(t.createdAt)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          const res = receiveTransfer(t.id);
                          if (res.ok) {
                            showToast(
                              `Transfer ${t.transferCode} berhasil diterima di ${LOCATIONS[opLocation].name}`
                            );
                          }
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Terima Barang
                      </Button>
                    </div>
                    <div className="space-y-1.5">
                      {t.items.map((item) => (
                        <div
                          key={item.productId}
                          className="flex items-center gap-2.5 rounded bg-white p-2 border border-[#DDE2E8]"
                        >
                          <ProductImage
                            src={item.imageUrl}
                            alt={item.productName}
                            size="xs"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#293442] truncate">
                              {item.productName}
                            </p>
                            <p className="text-[11px] text-[#6B7785]">
                              Varian: {item.variant}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[#4B8B70]">
                            {item.quantity}x
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
            <div className="flex items-center justify-between border-b border-[#DDE2E8] pb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#293442]">
                  Ringkasan Stok {LOCATIONS[opLocation].name}
                </h2>
                <p className="text-xs text-[#6B7785]">
                  Kondisi stok barang di lokasi operasional Anda
                </p>
              </div>
              <Link
                href="/inventory"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#4B8B70] hover:underline"
              >
                Lihat stok <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3">
                <p className="text-xs text-[#6B7785]">Stok Fisik</p>
                <p className="mt-1 text-xl font-semibold text-[#293442]">
                  {opTotals.physical}
                </p>
              </div>
              <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3">
                <p className="text-xs text-[#6B7785]">Dipesan</p>
                <p className="mt-1 text-xl font-semibold text-[#D99A27]">
                  {opTotals.reserved}
                </p>
              </div>
              <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3">
                <p className="text-xs text-[#6B7785]">Tersedia</p>
                <p className="mt-1 text-xl font-semibold text-[#27845D]">
                  {opTotals.available}
                </p>
              </div>
            </div>

            <div className="mt-4 border-t border-[#DDE2E8] pt-3">
              <p className="mb-2 text-xs font-semibold text-[#293442]">
                Aktivitas Pengambilan Terbaru
              </p>
              <div className="divide-y divide-[#DDE2E8]">
                {pickupActivities.slice(0, 4).map((mov) => (
                  <div
                    key={mov.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ProductImage
                        src={mov.imageUrl}
                        alt={mov.productName}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-[#293442] truncate">
                          {mov.notes}
                        </p>
                        <p className="text-[11px] text-[#6B7785]">
                          {formatDateTime(mov.date)}
                        </p>
                      </div>
                    </div>
                    <MovementTypeBadge type={mov.movementType} />
                  </div>
                ))}
                {pickupActivities.length === 0 && (
                  <p className="py-4 text-center text-xs text-[#6B7785]">
                    Belum ada aktivitas pengambilan terbaru.
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  // Dashboard Nabila (Owner)
  const totalProducts = products.length;
  const stockTotals = products.reduce(
    (acc, product) => {
      const level = getProductStockForFilter(product, locationFilter);
      acc.physical += level.physical;
      acc.reserved += level.reserved;
      acc.available += getAvailableStock(level);
      return acc;
    },
    { physical: 0, reserved: 0, available: 0 }
  );

  const filteredOrders =
    locationFilter === "all"
      ? orders
      : orders.filter((o) => o.pickupLocation === locationFilter);

  const todayPrefix = "2026-12-22";
  const todayOrders = filteredOrders.filter((o) =>
    o.createdAt.startsWith(todayPrefix)
  );
  const pendingPickups = filteredOrders.filter(
    (o) =>
      o.status === "pending" ||
      o.status === "processing" ||
      o.status === "ready_for_pickup"
  );

  const lowStockProducts = products.filter((p) =>
    isLowStock(p, locationFilter)
  );

  const filteredMovements =
    locationFilter === "all"
      ? stockMovements
      : stockMovements.filter((m) => m.location === locationFilter);

  const bandungTotals = products.reduce(
    (acc, p) => {
      acc.physical += p.stock.bandung_kota.physical;
      acc.reserved += p.stock.bandung_kota.reserved;
      acc.available += getAvailableStock(p.stock.bandung_kota);
      return acc;
    },
    { physical: 0, reserved: 0, available: 0 }
  );

  const majalayaTotals = products.reduce(
    (acc, p) => {
      acc.physical += p.stock.majalaya.physical;
      acc.reserved += p.stock.majalaya.reserved;
      acc.available += getAvailableStock(p.stock.majalaya);
      return acc;
    },
    { physical: 0, reserved: 0, available: 0 }
  );

  const totalCombinedPhysical =
    bandungTotals.physical + majalayaTotals.physical || 1;
  const bandungPct = Math.round(
    (bandungTotals.physical / totalCombinedPhysical) * 100
  );
  const majalayaPct = 100 - bandungPct;

  return (
    <AppShell
      title="Dasbor Owner"
      subtitle={`Ringkasan menyeluruh bisnis nurdia.co — ${
        locationFilter === "all"
          ? "Bandung Kota & Majalaya"
          : LOCATIONS[locationFilter].name
      }`}
      breadcrumbs={[{ label: "Dasbor" }]}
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
      {/* 6 KPI Ringkas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Produk"
          value={totalProducts}
          helper="SKU terdaftar"
          icon={<Package className="h-4 w-4" />}
        />
        <StatCard
          label="Total Stok Fisik"
          value={stockTotals.physical}
          helper="Unit di gudang"
          icon={<Boxes className="h-4 w-4" />}
        />
        <StatCard
          label="Total Stok Tersedia"
          value={stockTotals.available}
          helper="Siap dijual"
          tone="success"
          icon={<PackageCheck className="h-4 w-4" />}
        />
        <StatCard
          label="Total Stok Dipesan"
          value={stockTotals.reserved}
          helper="Teralokasi pesanan"
          tone="warning"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label="Pesanan Hari Ini"
          value={todayOrders.length}
          helper="Masuk hari ini"
          icon={<ShoppingBag className="h-4 w-4" />}
        />
        <StatCard
          label="Belum Diambil"
          value={pendingPickups.length}
          helper="Menunggu & siap ambil"
          tone={pendingPickups.length > 0 ? "warning" : "default"}
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
      </div>

      {/* Distribusi Stok + Produk Stok Menipis */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[#DDE2E8] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#293442]">
                Distribusi Stok Bandung Kota & Majalaya
              </h2>
              <p className="text-xs text-[#6B7785]">
                Perbandingan stok fisik, dipesan, dan tersedia di kedua lokasi
              </p>
            </div>
            <Link
              href="/locations"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#4B8B70] hover:underline"
            >
              Detail lokasi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 space-y-4">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E9EDF1] flex">
              <div
                style={{ width: `${bandungPct}%` }}
                className="bg-[#24364B] transition-all"
                title={`Bandung Kota: ${bandungPct}%`}
              />
              <div
                style={{ width: `${majalayaPct}%` }}
                className="bg-[#4B8B70] transition-all"
                title={`Majalaya: ${majalayaPct}%`}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#293442]">
                    Bandung Kota
                  </span>
                  <Badge tone="primary">{bandungPct}% porsi</Badge>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded bg-white p-2 border border-[#DDE2E8]">
                    <p className="text-[11px] text-[#6B7785]">Fisik</p>
                    <p className="text-sm font-semibold text-[#293442]">
                      {bandungTotals.physical}
                    </p>
                  </div>
                  <div className="rounded bg-white p-2 border border-[#DDE2E8]">
                    <p className="text-[11px] text-[#6B7785]">Dipesan</p>
                    <p className="text-sm font-semibold text-[#D99A27]">
                      {bandungTotals.reserved}
                    </p>
                  </div>
                  <div className="rounded bg-white p-2 border border-[#DDE2E8]">
                    <p className="text-[11px] text-[#6B7785]">Tersedia</p>
                    <p className="text-sm font-semibold text-[#27845D]">
                      {bandungTotals.available}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#293442]">
                    Majalaya
                  </span>
                  <Badge tone="info">{majalayaPct}% porsi</Badge>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded bg-white p-2 border border-[#DDE2E8]">
                    <p className="text-[11px] text-[#6B7785]">Fisik</p>
                    <p className="text-sm font-semibold text-[#293442]">
                      {majalayaTotals.physical}
                    </p>
                  </div>
                  <div className="rounded bg-white p-2 border border-[#DDE2E8]">
                    <p className="text-[11px] text-[#6B7785]">Dipesan</p>
                    <p className="text-sm font-semibold text-[#D99A27]">
                      {majalayaTotals.reserved}
                    </p>
                  </div>
                  <div className="rounded bg-white p-2 border border-[#DDE2E8]">
                    <p className="text-[11px] text-[#6B7785]">Tersedia</p>
                    <p className="text-sm font-semibold text-[#27845D]">
                      {majalayaTotals.available}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Produk Stok Menipis */}
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <div className="flex items-center justify-between border-b border-[#DDE2E8] pb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#D99A27]" />
              <h2 className="text-sm font-semibold text-[#293442]">
                Produk Stok Menipis
              </h2>
            </div>
            <Badge tone={lowStockProducts.length > 0 ? "warning" : "success"}>
              {lowStockProducts.length} item
            </Badge>
          </div>

          <div className="mt-3 space-y-2.5">
            {lowStockProducts.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B7785]">
                Semua produk berada di atas batas minimum.
              </p>
            ) : (
              lowStockProducts.slice(0, 5).map((product) => {
                const level = getProductStockForFilter(product, locationFilter);
                const avail = getAvailableStock(level);
                return (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-[#DDE2E8] bg-[#F8F9FA] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        size="xs"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#293442] truncate">
                          {product.name}
                        </p>
                        <p className="text-[11px] text-[#6B7785]">
                          {product.sku} • Min {product.lowStockThreshold}
                        </p>
                      </div>
                    </div>
                    <Badge tone={avail <= 0 ? "danger" : "warning"}>
                      Sisa {avail}
                    </Badge>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Pesanan Terbaru + Aktivitas Stok Terbaru */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <div className="flex items-center justify-between border-b border-[#DDE2E8] pb-3">
            <h2 className="text-sm font-semibold text-[#293442]">
              Pesanan Terbaru
            </h2>
            <Link
              href="/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#4B8B70] hover:underline"
            >
              Lihat semua <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-3 divide-y divide-[#DDE2E8]">
            {filteredOrders.slice(0, 5).map((order) => (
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
                    {order.customerName} • {order.source} •{" "}
                    {formatIDR(order.totalAmount)}
                  </p>
                </div>
                <OrderStatusBadge status={order.status} />
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          <div className="flex items-center justify-between border-b border-[#DDE2E8] pb-3">
            <h2 className="text-sm font-semibold text-[#293442]">
              Aktivitas Stok Terbaru
            </h2>
            <Link
              href="/stock-history"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#4B8B70] hover:underline"
            >
              Riwayat lengkap <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-3 divide-y divide-[#DDE2E8]">
            {filteredMovements.slice(0, 5).map((mov) => (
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
                    <p className="mt-0.5 text-[11px] text-[#6B7785] truncate">
                      {LOCATIONS[mov.location].name} • {mov.user} •{" "}
                      {formatDateTime(mov.date)}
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
    </AppShell>
  );
}
