"use client";

import React, { useMemo, useState } from "react";
import { MapPin, PackageCheck } from "lucide-react";
import { DemoShell } from "@/components/demo/DemoShell";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  LocationBadge,
  OrderStatusBadge,
} from "@/components/domain/StatusBadges";
import { PickupItemRow } from "@/components/domain/ProductImage";
import { DEMO_ORDERS } from "@/lib/demo/data";
import { LocationFilter } from "@/lib/types";
import { formatDateTime, formatIDR } from "@/lib/utils/format";

export default function DemoPickupsPage() {
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState<LocationFilter>("all");

  const activePickups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DEMO_ORDERS.filter((o) => {
      if (o.status === "completed" || o.status === "cancelled") return false;
      if (locationFilter !== "all" && o.pickupLocation !== locationFilter) {
        return false;
      }
      if (
        q &&
        !o.orderCode.toLowerCase().includes(q) &&
        !o.customerAlias.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, locationFilter]);

  return (
    <DemoShell
      title="Pengambilan Barang (Demo)"
      subtitle="Pratinjau antrean persiapan & pengambilan pesanan (tanpa tombol konfirmasi)"
      breadcrumbs={[
        { label: "Demo", href: "/demo" },
        { label: "Pengambilan Barang" },
      ]}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari kode pesanan atau pelanggan simulasi..."
          className="w-full sm:max-w-xs"
        />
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
      </div>

      {activePickups.length === 0 ? (
        <div className="rounded-lg border border-[#DDE2E8] bg-white">
          <EmptyState
            icon={<PackageCheck className="h-5 w-5" />}
            title="Tidak ada antrean pengambilan demo"
            description="Ubah filter lokasi atau kata kunci pencarian."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {activePickups.map((order) => (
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
                      {order.customerAlias}
                    </p>
                  </div>
                  <LocationBadge location={order.pickupLocation} />
                </div>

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
                    <span className="text-[#6B7785]">Total Simulasi</span>
                    <span className="text-[#4B8B70]">
                      {formatIDR(order.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#DDE2E8] text-[11px] text-[#6B7785]">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {formatDateTime(order.createdAt)}
                </span>
                <span className="font-medium text-[#6B7785]">
                  Hanya-Baca (Demo)
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </DemoShell>
  );
}
