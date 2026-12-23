"use client";

import React, { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { DemoShell } from "@/components/demo/DemoShell";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  LocationBadge,
  OrderStatusBadge,
  SourceBadge,
} from "@/components/domain/StatusBadges";
import { OrderItemRow, ProductImage } from "@/components/domain/ProductImage";
import { DEMO_ORDERS, DemoOrder } from "@/lib/demo/data";
import { LocationFilter } from "@/lib/types";
import { formatDateTime, formatIDR } from "@/lib/utils/format";

export default function DemoOrdersPage() {
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState<LocationFilter>("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [detailOrder, setDetailOrder] = useState<DemoOrder | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DEMO_ORDERS.filter((o) => {
      if (locationFilter !== "all" && o.pickupLocation !== locationFilter) {
        return false;
      }
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (
        q &&
        !o.orderCode.toLowerCase().includes(q) &&
        !o.customerAlias.toLowerCase().includes(q) &&
        !o.items.some((i) => i.productName.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [search, locationFilter, statusFilter]);

  const columns: Column<DemoOrder>[] = [
    {
      key: "code",
      header: "Kode Pesanan",
      render: (o) => (
        <div>
          <p className="font-semibold text-[#293442] whitespace-nowrap">
            {o.orderCode}
          </p>
          <p className="text-[11px] text-[#6B7785]">
            {formatDateTime(o.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Pelanggan (Simulasi)",
      render: (o) => (
        <span className="font-medium text-[#293442]">{o.customerAlias}</span>
      ),
    },
    {
      key: "item",
      header: "Produk",
      render: (o) => {
        const first = o.items[0];
        if (!first) return null;
        return (
          <div className="flex items-center gap-2.5 min-w-[180px]">
            <ProductImage
              src={first.imageUrl}
              alt={first.productName}
              size="xs"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#293442] truncate">
                {first.quantity}x {first.productName}
              </p>
              <p className="text-[11px] text-[#6B7785]">{first.variant}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: "source",
      header: "Saluran",
      render: (o) => <SourceBadge source={o.source} />,
    },
    {
      key: "location",
      header: "Lokasi Ambil",
      render: (o) => <LocationBadge location={o.pickupLocation} />,
    },
    {
      key: "total",
      header: "Total",
      render: (o) => (
        <span className="font-semibold text-[#293442] whitespace-nowrap">
          {formatIDR(o.totalAmount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (o) => <OrderStatusBadge status={o.status} />,
    },
    {
      key: "actions",
      header: "Detail",
      headerClassName: "text-right",
      className: "text-right",
      render: (o) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            setDetailOrder(o);
          }}
        >
          <Eye className="h-3.5 w-3.5" />
          Lihat
        </Button>
      ),
    },
  ];

  return (
    <DemoShell
      title="Daftar Pesanan Demo"
      subtitle="Simulasi daftar pesanan hanya-baca (tanpa aksi ubah atau hapus)"
      breadcrumbs={[{ label: "Demo", href: "/demo" }, { label: "Pesanan" }]}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari kode pesanan atau pelanggan simulasi..."
          className="w-full sm:max-w-xs"
        />
        <div className="flex flex-wrap items-center gap-2">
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
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { label: "Semua Status", value: "all" },
              { label: "Menunggu", value: "pending" },
              { label: "Diproses", value: "processing" },
              { label: "Siap Diambil", value: "ready_for_pickup" },
              { label: "Selesai", value: "completed" },
            ]}
          />
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(o) => o.id}
        onRowClick={(o) => setDetailOrder(o)}
        emptyState={
          <EmptyState
            title="Pesanan demo tidak ditemukan"
            description="Ubah filter pencarian untuk melihat data simulasi."
          />
        }
      />

      <Modal
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={
          detailOrder
            ? `Detail Pesanan ${detailOrder.orderCode}`
            : "Detail Pesanan Demo"
        }
        description="Tampilan detail hanya-baca (Demo Mode)"
        size="md"
        footer={
          <Button variant="outline" onClick={() => setDetailOrder(null)}>
            Tutup
          </Button>
        }
      >
        {detailOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={detailOrder.status} />
              <LocationBadge location={detailOrder.pickupLocation} />
              <SourceBadge source={detailOrder.source} />
            </div>
            <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3 text-xs">
              <p className="font-semibold text-[#293442]">
                {detailOrder.customerAlias}
              </p>
              <p className="text-[#6B7785] mt-0.5">
                Dibuat {formatDateTime(detailOrder.createdAt)}
              </p>
            </div>
            <div className="divide-y divide-[#DDE2E8] rounded-md border border-[#DDE2E8]">
              {detailOrder.items.map((item) => (
                <OrderItemRow
                  key={item.productId}
                  imageUrl={item.imageUrl}
                  productName={item.productName}
                  variant={item.variant}
                  sku={item.sku}
                  quantity={item.quantity}
                  unitPrice={item.unitPrice}
                />
              ))}
              <div className="flex items-center justify-between bg-[#F8F9FA] px-3 py-2.5 text-sm font-semibold">
                <span>Total</span>
                <span className="text-[#4B8B70]">
                  {formatIDR(detailOrder.totalAmount)}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </DemoShell>
  );
}
