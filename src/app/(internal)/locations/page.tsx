"use client";

import React, { useState } from "react";
import { Boxes, MapPin } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Tabs } from "@/components/ui/Tabs";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { ProductImage } from "@/components/domain/ProductImage";
import { StockConditionBadge } from "@/components/domain/StatusBadges";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { LOCATIONS, LocationId, Product } from "@/lib/types";
import { getAvailableStock } from "@/lib/utils/inventory";

export default function LocationsPage() {
  const { products } = useAppStore();
  const [selectedLoc, setSelectedLoc] = useState<LocationId>("bandung_kota");

  const buildSummary = (loc: LocationId) => {
    const withStock = products.filter((p) => p.stock[loc].physical > 0).length;
    const physical = products.reduce((s, p) => s + p.stock[loc].physical, 0);
    const reserved = products.reduce((s, p) => s + p.stock[loc].reserved, 0);
    const available = products.reduce(
      (s, p) => s + getAvailableStock(p.stock[loc]),
      0
    );
    return { withStock, physical, reserved, available };
  };

  const columns: Column<Product>[] = [
    {
      key: "product",
      header: "Produk",
      render: (p) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <ProductImage src={p.imageUrl} alt={p.name} size="sm" />
          <div className="min-w-0">
            <p className="font-medium text-[#293442] truncate">{p.name}</p>
            <p className="text-xs text-[#6B7785]">
              {p.variant} • <span className="font-mono">{p.sku}</span>
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Kategori",
      render: (p) => <Badge tone="neutral">{p.category}</Badge>,
    },
    {
      key: "physical",
      header: "Stok Fisik",
      render: (p) => (
        <span className="font-semibold text-[#293442]">
          {p.stock[selectedLoc].physical}
        </span>
      ),
    },
    {
      key: "reserved",
      header: "Stok Dipesan",
      render: (p) => (
        <span className="font-medium text-[#D99A27]">
          {p.stock[selectedLoc].reserved}
        </span>
      ),
    },
    {
      key: "available",
      header: "Stok Tersedia",
      render: (p) => (
        <span className="font-semibold text-[#4B8B70]">
          {getAvailableStock(p.stock[selectedLoc])}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <StockConditionBadge
          available={getAvailableStock(p.stock[selectedLoc])}
          threshold={p.lowStockThreshold}
        />
      ),
    },
  ];

  return (
    <AppShell
      title="Lokasi"
      subtitle="Ringkasan dan rincian stok terpisah untuk Bandung Kota dan Majalaya"
      breadcrumbs={[{ label: "Lokasi" }]}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {(["bandung_kota", "majalaya"] as const).map((locId) => {
          const info = LOCATIONS[locId];
          const sum = buildSummary(locId);
          const isSelected = selectedLoc === locId;
          return (
            <div
              key={locId}
              onClick={() => setSelectedLoc(locId)}
              className={`rounded-lg border bg-white p-4 transition-all cursor-pointer ${
                isSelected
                  ? "border-[#4B8B70] ring-1 ring-[#4B8B70]"
                  : "border-[#DDE2E8] hover:border-[#B5BFB8]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#EDF2F7] text-[#4B8B70]">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#293442]">
                      {info.name}
                    </h2>
                    <p className="text-xs text-[#6B7785]">{info.address}</p>
                  </div>
                </div>
                <Badge tone={locId === "bandung_kota" ? "primary" : "info"}>
                  {sum.withStock} produk aktif
                </Badge>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-2.5">
                  <p className="text-[11px] text-[#6B7785]">Stok Fisik</p>
                  <p className="text-base font-semibold text-[#293442]">
                    {sum.physical}
                  </p>
                </div>
                <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-2.5">
                  <p className="text-[11px] text-[#6B7785]">Dipesan</p>
                  <p className="text-base font-semibold text-[#D99A27]">
                    {sum.reserved}
                  </p>
                </div>
                <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-2.5">
                  <p className="text-[11px] text-[#6B7785]">Tersedia</p>
                  <p className="text-base font-semibold text-[#27845D]">
                    {sum.available}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Boxes className="h-4 w-4 text-[#4B8B70]" />
            <h3 className="text-sm font-semibold text-[#293442]">
              Detail Stok — {LOCATIONS[selectedLoc].name}
            </h3>
          </div>
          <Tabs
            activeId={selectedLoc}
            onChange={(id) => setSelectedLoc(id as LocationId)}
            items={[
              { id: "bandung_kota", label: "Bandung Kota" },
              { id: "majalaya", label: "Majalaya" },
            ]}
          />
        </div>

        <DataTable
          data={products}
          columns={columns}
          keyExtractor={(p) => `${selectedLoc}-${p.id}`}
          pageSize={10}
        />
      </div>
    </AppShell>
  );
}
