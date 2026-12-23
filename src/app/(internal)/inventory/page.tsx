"use client";

import React, { useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  FieldWrapper,
  SelectInput,
  TextareaInput,
  TextInput,
} from "@/components/ui/FormFields";
import {
  LocationBadge,
  StockConditionBadge,
} from "@/components/domain/StatusBadges";
import { ProductImage } from "@/components/domain/ProductImage";
import { useToast } from "@/components/ui/Toast";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { canPerformAction } from "@/lib/auth/permissions";
import { LOCATIONS, LocationFilter, LocationId, Product } from "@/lib/types";
import { stockAdjustmentSchema } from "@/lib/validation/schemas";
import { getAvailableStock } from "@/lib/utils/inventory";

interface InventoryRow {
  rowKey: string;
  product: Product;
  location: LocationId;
  physical: number;
  reserved: number;
  available: number;
}

export default function InventoryPage() {
  const {
    activeAccountId,
    products,
    categories,
    locationFilter,
    setLocationFilter,
    adjustStock,
  } = useAppStore();
  const { showToast } = useToast();

  const canAdjust = canPerformAction(activeAccountId, "adjust_stock");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [conditionFilter, setConditionFilter] = useState("all");

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjProductId, setAdjProductId] = useState("");
  const [adjLocation, setAdjLocation] = useState<LocationId>("bandung_kota");
  const [adjMode, setAdjMode] = useState<"add" | "remove" | "set_physical">(
    "add"
  );
  const [adjQuantity, setAdjQuantity] = useState("1");
  const [adjNotes, setAdjNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const rows: InventoryRow[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    const locationsToShow: LocationId[] =
      locationFilter === "all"
        ? ["bandung_kota", "majalaya"]
        : [locationFilter];

    const list: InventoryRow[] = [];
    products.forEach((product) => {
      if (categoryFilter !== "all" && product.category !== categoryFilter) {
        return;
      }
      if (
        q &&
        !product.name.toLowerCase().includes(q) &&
        !product.sku.toLowerCase().includes(q) &&
        !product.variant.toLowerCase().includes(q)
      ) {
        return;
      }

      locationsToShow.forEach((loc) => {
        const s = product.stock[loc];
        const available = getAvailableStock(s);

        if (conditionFilter === "tersedia" && available <= product.lowStockThreshold) {
          return;
        }
        if (
          conditionFilter === "menipis" &&
          (available <= 0 || available > product.lowStockThreshold)
        ) {
          return;
        }
        if (conditionFilter === "habis" && available > 0) {
          return;
        }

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
  }, [products, search, locationFilter, categoryFilter, conditionFilter]);

  const openAdjustModal = (product?: Product, location?: LocationId) => {
    if (!canAdjust) return;
    setAdjProductId(product?.id || products[0]?.id || "");
    setAdjLocation(
      location || (locationFilter === "all" ? "bandung_kota" : locationFilter)
    );
    setAdjMode("add");
    setAdjQuantity("1");
    setAdjNotes("");
    setErrors({});
    setAdjustOpen(true);
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = stockAdjustmentSchema.safeParse({
      productId: adjProductId,
      location: adjLocation,
      mode: adjMode,
      quantity: adjQuantity,
      notes: adjNotes,
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const key = String(issue.path[0] || "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const res = adjustStock(parsed.data);
    if (!res.ok) {
      setErrors({ quantity: res.error || "Gagal menyesuaikan stok" });
      return;
    }

    showToast(`Stok di ${LOCATIONS[adjLocation].name} berhasil diperbarui`);
    setAdjustOpen(false);
  };

  const columns: Column<InventoryRow>[] = [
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
              {r.product.variant} •{" "}
              <span className="font-mono">{r.product.sku}</span>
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
      header: "Stok Dipesan",
      render: (r) =>
        r.reserved > 0 ? (
          <Badge tone="warning">{r.reserved} dipesan</Badge>
        ) : (
          <span className="text-xs text-[#6B7785]">0</span>
        ),
    },
    {
      key: "available",
      header: "Stok Tersedia",
      render: (r) => (
        <span className="font-semibold text-[#4B8B70]">{r.available}</span>
      ),
    },
    {
      key: "status",
      header: "Status Stok",
      render: (r) => (
        <StockConditionBadge
          available={r.available}
          threshold={r.product.lowStockThreshold}
        />
      ),
    },
    ...(canAdjust
      ? [
          {
            key: "actions",
            header: "Aksi",
            headerClassName: "text-right",
            className: "text-right",
            render: (r: InventoryRow) => (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openAdjustModal(r.product, r.location)}
              >
                Atur Stok
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <AppShell
      title="Persediaan"
      subtitle="Pantau Stok Fisik, Stok Dipesan, dan Stok Tersedia di Bandung Kota & Majalaya"
      breadcrumbs={[{ label: "Persediaan" }]}
      actions={
        canAdjust ? (
          <Button onClick={() => openAdjustModal()}>
            <SlidersHorizontal className="h-4 w-4" />
            Penyesuaian Stok
          </Button>
        ) : undefined
      }
    >
      {/* Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari nama produk, varian, atau SKU..."
          className="w-full lg:max-w-xs"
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
            label="Kategori"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[
              { label: "Semua Kategori", value: "all" },
              ...categories.map((c) => ({ label: c, value: c })),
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

      {/* Tabel Persediaan */}
      <DataTable
        data={rows}
        columns={columns}
        keyExtractor={(r) => r.rowKey}
        pageSize={10}
        emptyState={
          <EmptyState
            title="Tidak ada data persediaan"
            description="Ubah filter pencarian, lokasi, atau kondisi stok untuk melihat data."
          />
        }
      />

      {/* Modal Penyesuaian Stok (Khusus Nabila) */}
      {canAdjust && (
        <Modal
          open={adjustOpen}
          onClose={() => setAdjustOpen(false)}
          title="Penyesuaian Stok"
          description="Catat stok masuk, pengurangan barang rusak, atau koreksi stok fisik."
          size="md"
          footer={
            <>
              <Button variant="outline" onClick={() => setAdjustOpen(false)}>
                Batal
              </Button>
              <Button type="submit" form="stock-adjust-form">
                Simpan Perubahan
              </Button>
            </>
          }
        >
          <form
            id="stock-adjust-form"
            onSubmit={handleAdjustSubmit}
            className="space-y-4"
          >
            <FieldWrapper label="Produk" required error={errors.productId}>
              <SelectInput
                value={adjProductId}
                onChange={(e) => setAdjProductId(e.target.value)}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} ({p.variant})
                  </option>
                ))}
              </SelectInput>
            </FieldWrapper>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldWrapper label="Lokasi" required error={errors.location}>
                <SelectInput
                  value={adjLocation}
                  onChange={(e) => setAdjLocation(e.target.value as LocationId)}
                >
                  <option value="bandung_kota">Bandung Kota</option>
                  <option value="majalaya">Majalaya</option>
                </SelectInput>
              </FieldWrapper>

              <FieldWrapper
                label="Jenis Perubahan"
                required
                error={errors.mode}
              >
                <SelectInput
                  value={adjMode}
                  onChange={(e) =>
                    setAdjMode(
                      e.target.value as "add" | "remove" | "set_physical"
                    )
                  }
                >
                  <option value="add">Stok Masuk (+ Tambah)</option>
                  <option value="remove">Stok Keluar (- Kurangi)</option>
                  <option value="set_physical">Atur Jumlah Fisik</option>
                </SelectInput>
              </FieldWrapper>
            </div>

            <FieldWrapper label="Jumlah" required error={errors.quantity}>
              <TextInput
                type="number"
                min={0}
                value={adjQuantity}
                onChange={(e) => setAdjQuantity(e.target.value)}
              />
            </FieldWrapper>

            <FieldWrapper
              label="Catatan / Alasan"
              required
              error={errors.notes}
              hint="Tercatat otomatis di Riwayat Stok."
            >
              <TextareaInput
                value={adjNotes}
                onChange={(e) => setAdjNotes(e.target.value)}
                placeholder="Contoh: Restock supplier batch #12, atau koreksi hitung fisik rak"
              />
            </FieldWrapper>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
