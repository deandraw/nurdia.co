"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, MapPin, PackageCheck, Phone } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { Tabs } from "@/components/ui/Tabs";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  LocationBadge,
  OrderStatusBadge,
} from "@/components/domain/StatusBadges";
import { PickupItemRow } from "@/components/domain/ProductImage";
import { useToast } from "@/components/ui/Toast";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { Order } from "@/lib/types";
import { formatDateTime, formatIDR } from "@/lib/utils/format";

export default function PickupsPage() {
  const { orders, locationFilter, confirmPickup, updateOrderStatus } =
    useAppStore();
  const { showToast } = useToast();

  const [tab, setTab] = useState<"ready" | "pending">("ready");
  const [search, setSearch] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<Order | null>(null);

  const locationOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (locationFilter !== "all" && o.pickupLocation !== locationFilter) {
        return false;
      }
      if (q) {
        const hit =
          o.customerName.toLowerCase().includes(q) ||
          o.orderCode.toLowerCase().includes(q) ||
          o.items.some((i) => i.productName.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [orders, locationFilter, search]);

  const readyOrders = locationOrders.filter(
    (o) => o.status === "ready_for_pickup"
  );
  const pendingOrders = locationOrders.filter(
    (o) => o.status === "pending" || o.status === "processing"
  );

  const activeList = tab === "ready" ? readyOrders : pendingOrders;

  const handleConfirmPickup = () => {
    if (!confirmTarget) return;
    const res = confirmPickup(confirmTarget.id);
    if (!res.ok) {
      showToast(res.error || "Gagal mengonfirmasi pengambilan", "error");
      return;
    }
    showToast(
      `Pengambilan pesanan ${confirmTarget.orderCode} (${confirmTarget.customerName}) selesai dicatat`
    );
    setConfirmTarget(null);
  };

  return (
    <AppShell
      title="Pengambilan Barang"
      subtitle="Periksa gambar barang, siapkan pesanan, dan konfirmasi serah terima ke pelanggan"
      breadcrumbs={[{ label: "Pengambilan Barang" }]}
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Tabs
            activeId={tab}
            onChange={(id) => setTab(id as "ready" | "pending")}
            items={[
              {
                id: "ready",
                label: "Siap Diambil",
                count: readyOrders.length,
              },
              {
                id: "pending",
                label: "Perlu Disiapkan",
                count: pendingOrders.length,
              },
            ]}
          />

          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari kode pesanan atau nama pelanggan..."
            className="w-full sm:max-w-xs"
          />
        </div>

        {activeList.length === 0 ? (
          <div className="rounded-lg border border-[#DDE2E8] bg-white">
            <EmptyState
              icon={<PackageCheck className="h-5 w-5" />}
              title={
                tab === "ready"
                  ? "Tidak ada pesanan siap diambil"
                  : "Tidak ada pesanan yang perlu disiapkan"
              }
              description="Pesanan baru untuk lokasi ini akan muncul secara otomatis di sini."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {activeList.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between rounded-lg border border-[#DDE2E8] bg-white p-4 space-y-3"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#293442]">
                          {order.orderCode}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="mt-1 text-base font-semibold text-[#293442]">
                        {order.customerName}
                      </p>
                      <p className="flex items-center gap-1.5 text-xs text-[#6B7785]">
                        <Phone className="h-3 w-3" />
                        {order.customerPhone}
                      </p>
                    </div>
                    <LocationBadge location={order.pickupLocation} />
                  </div>

                  {/* Daftar Produk dengan Gambar Jelas */}
                  <div className="space-y-2 rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-2.5">
                    {order.items.map((item) => (
                      <PickupItemRow
                        key={item.productId}
                        imageUrl={item.imageUrl}
                        productName={item.productName}
                        variant={item.variant}
                        sku={item.sku}
                        quantity={item.quantity}
                        location={order.pickupLocation}
                      />
                    ))}
                    <div className="flex items-center justify-between px-1 pt-1 text-xs font-semibold">
                      <span className="text-[#6B7785]">Total Tagihan</span>
                      <span className="text-[#4B8B70]">
                        {formatIDR(order.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {order.notes && (
                    <p className="text-xs text-[#4E5B69] bg-[#FDF6E9] border border-[#F3DFB4] rounded px-2.5 py-1.5">
                      Catatan: {order.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-3 border-t border-[#DDE2E8] sm:flex-row sm:items-center sm:justify-between">
                  <span className="flex items-center gap-1 text-[11px] text-[#6B7785]">
                    <MapPin className="h-3 w-3" />
                    {formatDateTime(order.updatedAt)}
                  </span>

                  {order.status === "ready_for_pickup" ? (
                    <Button
                      size="lg"
                      className="w-full sm:w-auto"
                      onClick={() => setConfirmTarget(order)}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Konfirmasi Pengambilan
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      variant="secondary"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        const res = updateOrderStatus(
                          order.id,
                          "ready_for_pickup"
                        );
                        if (res.ok) {
                          showToast(
                            `Pesanan ${order.orderCode} ditandai Siap Diambil`
                          );
                        }
                      }}
                    >
                      Tandai Siap Diambil
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmPickup}
        title="Konfirmasi Pengambilan Barang"
        message={
          confirmTarget
            ? `Pastikan seluruh barang pada pesanan ${confirmTarget.orderCode} sudah diserahkan kepada ${confirmTarget.customerName}. Lanjutkan penyelesaian pengambilan?`
            : ""
        }
        confirmLabel="Ya, Selesaikan Pengambilan"
        cancelLabel="Batal"
      />
    </AppShell>
  );
}
