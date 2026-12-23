"use client";

import React, { useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { DemoShell } from "@/components/demo/DemoShell";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductImage } from "@/components/domain/ProductImage";
import { DEMO_PRODUCTS, DemoProduct } from "@/lib/demo/data";
import { DEFAULT_CATEGORIES } from "@/lib/types";
import { formatIDR } from "@/lib/utils/format";

export default function DemoProductsPage() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"name" | "price_asc" | "price_desc">(
    "name"
  );
  const [detailProduct, setDetailProduct] = useState<DemoProduct | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = DEMO_PRODUCTS.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) {
        return false;
      }
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.variant.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price_asc") return a.sellingPrice - b.sellingPrice;
      if (sortBy === "price_desc") return b.sellingPrice - a.sellingPrice;
      return a.name.localeCompare(b.name);
    });
  }, [search, categoryFilter, sortBy]);

  const columns: Column<DemoProduct>[] = [
    {
      key: "product",
      header: "Produk",
      render: (p) => (
        <div className="flex items-center gap-3 min-w-[200px]">
          <ProductImage src={p.imageUrl} alt={p.name} size="sm" />
          <div className="min-w-0">
            <p className="font-medium text-[#293442] truncate">{p.name}</p>
            <p className="text-xs font-mono text-[#6B7785]">{p.sku}</p>
          </div>
        </div>
      ),
    },
    {
      key: "variant",
      header: "Varian",
      render: (p) => <span className="text-xs text-[#4E5B69]">{p.variant}</span>,
    },
    {
      key: "category",
      header: "Kategori",
      render: (p) => <Badge tone="neutral">{p.category}</Badge>,
    },
    {
      key: "price",
      header: "Harga Jual",
      render: (p) => (
        <span className="font-medium text-[#293442] whitespace-nowrap">
          {formatIDR(p.sellingPrice)}
        </span>
      ),
    },
    {
      key: "bandung",
      header: "Bandung Kota",
      render: (p) => (
        <span className="text-xs text-[#293442] whitespace-nowrap">
          <strong>
            {Math.max(0, p.stock.bandung_kota.physical - p.stock.bandung_kota.reserved)}
          </strong>{" "}
          tersedia
        </span>
      ),
    },
    {
      key: "majalaya",
      header: "Majalaya",
      render: (p) => (
        <span className="text-xs text-[#293442] whitespace-nowrap">
          <strong>
            {Math.max(0, p.stock.majalaya.physical - p.stock.majalaya.reserved)}
          </strong>{" "}
          tersedia
        </span>
      ),
    },
    {
      key: "detail",
      header: "Detail",
      headerClassName: "text-right",
      className: "text-right",
      render: (p) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            setDetailProduct(p);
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
      title="Katalog Produk Demo"
      subtitle="Tampilan hanya-baca katalog produk simulasi (tanpa harga modal)"
      breadcrumbs={[{ label: "Demo", href: "/demo" }, { label: "Produk" }]}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari nama produk, varian, atau SKU..."
          className="w-full sm:max-w-xs"
        />
        <div className="flex flex-wrap items-center gap-2">
          <FilterDropdown
            label="Kategori"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { label: "Semua Kategori", value: "all" },
              ...DEFAULT_CATEGORIES.map((c) => ({ label: c, value: c })),
            ]}
          />
          <FilterDropdown
            label="Urutkan"
            value={sortBy}
            onChange={(v) =>
              setSortBy(v as "name" | "price_asc" | "price_desc")
            }
            options={[
              { label: "Nama A–Z", value: "name" },
              { label: "Harga Terendah", value: "price_asc" },
              { label: "Harga Tertinggi", value: "price_desc" },
            ]}
          />
        </div>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(p) => p.id}
        onRowClick={(p) => setDetailProduct(p)}
        emptyState={
          <EmptyState
            title="Produk demo tidak ditemukan"
            description="Ubah kata kunci pencarian atau filter kategori."
          />
        }
      />

      <Modal
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name || "Detail Produk Demo"}
        description={
          detailProduct
            ? `SKU: ${detailProduct.sku} • Varian: ${detailProduct.variant}`
            : undefined
        }
        size="md"
        footer={
          <Button variant="outline" onClick={() => setDetailProduct(null)}>
            Tutup
          </Button>
        }
      >
        {detailProduct && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
              <ProductImage
                src={detailProduct.imageUrl}
                alt={detailProduct.name}
                size="xl"
              />
              <div className="flex-1 space-y-2 w-full">
                <Badge tone="neutral">{detailProduct.category}</Badge>
                <p className="text-sm text-[#4E5B69] leading-relaxed">
                  {detailProduct.description}
                </p>
                <div className="rounded-md border border-[#DDE2E8] p-3">
                  <p className="text-xs text-[#6B7785]">Harga Jual</p>
                  <p className="mt-0.5 text-base font-semibold text-[#4B8B70]">
                    {formatIDR(detailProduct.sellingPrice)}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {(["bandung_kota", "majalaya"] as const).map((loc) => {
                    const s = detailProduct.stock[loc];
                    const avail = Math.max(0, s.physical - s.reserved);
                    return (
                      <div
                        key={loc}
                        className="rounded-md border border-[#E9EDF1] bg-[#F8F9FA] p-2.5 text-xs"
                      >
                        <p className="font-semibold text-[#24364B]">
                          {loc === "bandung_kota" ? "Bandung Kota" : "Majalaya"}
                        </p>
                        <p className="mt-1 text-[#6B7785]">
                          Fisik: <strong className="text-[#293442]">{s.physical}</strong> • Dipesan:{" "}
                          <strong className="text-[#D99A27]">{s.reserved}</strong>
                        </p>
                        <p className="text-[#27845D] font-medium">
                          Tersedia: {avail}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#929CA7]">
                  Tampilan Hanya-Baca (Demo) — Harga modal tidak ditampilkan.
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </DemoShell>
  );
}
