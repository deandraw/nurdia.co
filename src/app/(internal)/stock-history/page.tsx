"use client";

import React, { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Tabs } from "@/components/ui/Tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  LocationBadge,
  MovementTypeBadge,
} from "@/components/domain/StatusBadges";
import { ProductImage } from "@/components/domain/ProductImage";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { getOperationalLocation } from "@/lib/auth/permissions";
import { LOCATIONS, LocationFilter, StockMovement } from "@/lib/types";
import { formatDateTime } from "@/lib/utils/format";

export default function StockHistoryPage() {
  const {
    activeAccountId,
    stockMovements,
    locationFilter,
    setLocationFilter,
  } = useAppStore();

  const isDindin = activeAccountId === "dindin_fam";
  const opLocation = getOperationalLocation(activeAccountId) || "majalaya";

  const [viewTab, setViewTab] = useState<"table" | "timeline">("table");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stockMovements.filter((m) => {
      if (isDindin && m.location !== opLocation) {
        return false;
      }
      if (!isDindin && locationFilter !== "all" && m.location !== locationFilter) {
        return false;
      }
      if (typeFilter !== "all" && m.movementType !== typeFilter) return false;
      if (q) {
        const hit =
          m.productName.toLowerCase().includes(q) ||
          m.sku.toLowerCase().includes(q) ||
          m.notes.toLowerCase().includes(q) ||
          m.user.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [
    stockMovements,
    isDindin,
    opLocation,
    locationFilter,
    typeFilter,
    search,
  ]);

  const columns: Column<StockMovement>[] = [
    {
      key: "date",
      header: "Tanggal & Waktu",
      render: (m) => (
        <span className="text-xs text-[#6B7785] whitespace-nowrap">
          {formatDateTime(m.date)}
        </span>
      ),
    },
    {
      key: "product",
      header: "Produk",
      render: (m) => (
        <div className="flex items-center gap-2.5 min-w-[190px]">
          <ProductImage src={m.imageUrl} alt={m.productName} size="xs" />
          <div className="min-w-0">
            <p className="font-medium text-[#293442] truncate">
              {m.productName}
            </p>
            <p className="text-[11px] text-[#6B7785]">
              {m.variant} • <span className="font-mono">{m.sku}</span>
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "type",
      header: "Jenis Perubahan",
      render: (m) => <MovementTypeBadge type={m.movementType} />,
    },
    {
      key: "qty",
      header: "Jumlah",
      render: (m) => (
        <span
          className={`font-semibold ${
            m.quantityDelta >= 0 ? "text-[#27845D]" : "text-[#D9534F]"
          }`}
        >
          {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
        </span>
      ),
    },
    {
      key: "location",
      header: "Lokasi",
      render: (m) => <LocationBadge location={m.location} />,
    },
    {
      key: "user",
      header: "Pengguna",
      render: (m) => (
        <span className="text-xs font-medium text-[#293442]">{m.user}</span>
      ),
    },
    {
      key: "notes",
      header: "Keterangan",
      render: (m) => (
        <span className="text-xs text-[#4E5B69]">{m.notes}</span>
      ),
    },
  ];

  return (
    <AppShell
      title={isDindin ? "Riwayat Aktivitas" : "Riwayat Stok & Aktivitas"}
      subtitle={
        isDindin
          ? `Catatan aktivitas operasional di ${LOCATIONS[opLocation].name}`
          : "Catatan lengkap setiap stok masuk, keluar, reservasi, transfer, dan pengambilan"
      }
      breadcrumbs={[{ label: isDindin ? "Riwayat Aktivitas" : "Riwayat Stok" }]}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          activeId={viewTab}
          onChange={(id) => setViewTab(id as "table" | "timeline")}
          items={[
            { id: "table", label: "Tabel Riwayat" },
            { id: "timeline", label: "Linimasa Aktivitas" },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari produk, SKU, atau catatan..."
            className="w-full sm:w-56"
          />
          {!isDindin && (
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
          )}
          <FilterDropdown
            label="Aktivitas"
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { label: "Semua Aktivitas", value: "all" },
              { label: "Stok Masuk", value: "stock_in" },
              { label: "Stok Keluar", value: "stock_out" },
              { label: "Penyesuaian Stok", value: "adjustment" },
              { label: "Reservasi Pesanan", value: "order_reserved" },
              { label: "Pembatalan Reservasi", value: "reservation_cancelled" },
              { label: "Pengambilan Barang", value: "order_picked_up" },
              { label: "Transfer Stok", value: "transfer_out" },
              { label: "Penerimaan Transfer", value: "transfer_in" },
            ]}
          />
        </div>
      </div>

      {viewTab === "table" ? (
        <DataTable
          data={filteredMovements}
          columns={columns}
          keyExtractor={(m) => m.id}
          pageSize={10}
          emptyState={
            <EmptyState
              title="Belum ada riwayat aktivitas"
              description="Ubah filter pencarian untuk melihat catatan lainnya."
            />
          }
        />
      ) : (
        <div className="rounded-lg border border-[#DDE2E8] bg-white p-4">
          {filteredMovements.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat aktivitas"
              description="Aktivitas stok dan pengambilan akan tampil di sini."
            />
          ) : (
            <div className="space-y-4">
              {filteredMovements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-start gap-3 border-b border-[#DDE2E8] pb-3 last:border-b-0 last:pb-0"
                >
                  <ProductImage
                    src={m.imageUrl}
                    alt={m.productName}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <MovementTypeBadge type={m.movementType} />
                      <LocationBadge location={m.location} />
                      <span className="text-xs font-semibold text-[#293442]">
                        {m.productName} ({m.variant})
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#4E5B69]">{m.notes}</p>
                    <p className="mt-0.5 text-[11px] text-[#6B7785]">
                      Oleh {m.user} • {formatDateTime(m.date)}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold whitespace-nowrap ${
                      m.quantityDelta >= 0
                        ? "text-[#27845D]"
                        : "text-[#D9534F]"
                    }`}
                  >
                    {m.quantityDelta >= 0
                      ? `+${m.quantityDelta}`
                      : m.quantityDelta}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
