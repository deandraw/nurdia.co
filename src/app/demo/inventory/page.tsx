"use client";

import React, { useMemo, useState } from "react";
import { DemoShell } from "@/components/demo/DemoShell";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  LocationBadge,
  StockConditionBadge,
} from "@/components/domain/StatusBadges";
import { ProductImage } from "@/components/domain/ProductImage";
import { DEMO_PRODUCTS, DemoProduct } from "@/lib/demo/data";
import { LocationFilter, LocationId } from "@/lib/types";

interface DemoInventoryRow {
  rowKey: string;
  product: DemoProduct;
  location: LocationId;
  physical: number;
  reserved: number;
  available: number;
}

export default function DemoInventoryPage() {
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState<LocationFilter>("all");
  const [conditionFilter, setConditionFilter] = useState("all");

  const rows: DemoInventoryRow[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    const locs: LocationId[] =
      locationFilter === "all"
        ? ["bandung_kota", "majalaya"]
        : [locationFilter];

    const list: DemoInventoryRow[] = [];
    DEMO_PRODUCTS.forEach((product) => {
      if (
        q &&
        !product.name.toLowerCase().includes(q) &&
        !product.sku.toLowerCase().includes(q)
      ) {
        return;
      }

      locs.forEach((loc) => {
        const s = product.stock[loc];
        const available = Math.max(0, s.physical - s.reserved);
        if (
          conditionFilter === "tersedia" &&
          available <= product.lowStockThreshold
        ) {
          return;
        }
        if (
          conditionFilter === "menipis" &&
          (available <= 0 || available > product.lowStockThreshold)
        ) {
          return;
        }
        if (conditionFilter === "habis" && available > 0) return;

        list.push({
          rowKey: `${product.id}-${loc}`,
          product,
          location: loc,
          physical: s.physical,
          reserved: s.reserved,
          available,
        });
      });
    });

    return list;
  }, [search, locationFilter, conditionFilter]);

  const columns: Column<DemoInventoryRow>[] = [
    {
      key: "product",
      header: "Produk",
      render: (r) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <ProductImage
            src={r.product.imageUrl}
            alt={r.product.name}
            size="sm"
          />
          <div className="min-w-0">
            <p className="font-medium text-[#293442] truncate">
              {r.product.name}
            </p>
            <p className="text-xs text-[#6B7785]">
              {r.product.variant} • <span className="font-mono">{r.product.sku}</span>
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "location",
      header: "Lokasi",
      render: (r) => <LocationBadge location={r.location} />,
    },
    {
      key: "physical",
      header: "Stok Fisik",
      render: (r) => (
        <span className="font-semibold text-[#293442]">{r.physical}</span>
      ),
    },
    {
      key: "reserved",
      header: "Dipesan",
      render: (r) =>
        r.reserved > 0 ? (
          <Badge tone="warning">{r.reserved} dipesan</Badge>
        ) : (
          <span className="text-xs text-[#6B7785]">0</span>
        ),
    },
    {
      key: "available",
      header: "Tersedia",
      render: (r) => (
        <span className="font-semibold text-[#4B8B70]">{r.available}</span>
      ),
    },
    {
      key: "status",
      header: "Kondisi",
      render: (r) => (
        <StockConditionBadge
          available={r.available}
          threshold={r.product.lowStockThreshold}
        />
      ),
    },
  ];

  return (
    <DemoShell
      title="Persediaan Demo"
      subtitle="Simulasi stok fisik, dipesan, dan tersedia di Bandung Kota & Majalaya"
      breadcrumbs={[{ label: "Demo", href: "/demo" }, { label: "Persediaan" }]}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari produk atau SKU..."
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
            label="Kondisi"
            value={conditionFilter}
            onChange={setConditionFilter}
            options={[
              { label: "Semua Kondisi", value: "all" },
              { label: "Tersedia", value: "tersedia" },
              { label: "Menipis", value: "menipis" },
              { label: "Habis", value: "habis" },
            ]}
          />
        </div>
      </div>

      <DataTable
        data={rows}
        columns={columns}
        keyExtractor={(r) => r.rowKey}
        pageSize={10}
        emptyState={
          <EmptyState
            title="Data persediaan demo kosong"
            description="Ubah filter untuk melihat data simulasi."
          />
        }
      />
    </DemoShell>
  );
}
