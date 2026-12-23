"use client";

import React, { useMemo, useState } from "react";
import { Edit2, Eye, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  FieldWrapper,
  SelectInput,
  TextareaInput,
  TextInput,
} from "@/components/ui/FormFields";
import { ProductStatusBadge } from "@/components/domain/StatusBadges";
import {
  ProductImage,
  ProductImageUpload,
} from "@/components/domain/ProductImage";
import { useToast } from "@/components/ui/Toast";
import { useAppStore } from "@/lib/store/AppStoreContext";
import {
  Product,
  ProductCategory,
  ProductStatus,
} from "@/lib/types";
import { productSchema } from "@/lib/validation/schemas";
import { formatDateTime, formatIDR } from "@/lib/utils/format";
import { getAvailableStock } from "@/lib/utils/inventory";

interface ProductFormState {
  sku: string;
  name: string;
  variant: string;
  category: ProductCategory;
  costPrice: string;
  sellingPrice: string;
  lowStockThreshold: string;
  status: ProductStatus;
  description: string;
  imageUrl: string | null;
  initialBandungStock: string;
  initialMajalayaStock: string;
}

const emptyForm: ProductFormState = {
  sku: "",
  name: "",
  variant: "",
  category: "Skincare",
  costPrice: "",
  sellingPrice: "",
  lowStockThreshold: "8",
  status: "aktif",
  description: "",
  imageUrl: null,
  initialBandungStock: "0",
  initialMajalayaStock: "0",
};

export default function ProductsPage() {
  const { products, categories, addProduct, updateProduct, deleteProduct } =
    useAppStore();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchesCat =
        categoryFilter === "all" || p.category === categoryFilter;
      const matchesStatus =
        statusFilter === "all" || p.status === statusFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.variant.toLowerCase().includes(q);
      return matchesCat && matchesStatus && matchesQuery;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const openCreate = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      variant: product.variant,
      category: product.category,
      costPrice: String(product.costPrice),
      sellingPrice: String(product.sellingPrice),
      lowStockThreshold: String(product.lowStockThreshold),
      status: product.status,
      description: product.description,
      imageUrl: product.imageUrl,
      initialBandungStock: String(product.stock.bandung_kota.physical),
      initialMajalayaStock: String(product.stock.majalaya.physical),
    });
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = productSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const key = String(issue.path[0] || "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const result = editingProduct
      ? updateProduct(editingProduct.id, parsed.data)
      : addProduct(parsed.data);

    if (!result.ok) {
      setErrors({ sku: result.error || "Gagal menyimpan produk" });
      return;
    }

    showToast(
      editingProduct
        ? `Produk ${parsed.data.name} berhasil diperbarui`
        : `Produk ${parsed.data.name} ditambahkan ke katalog`
    );
    setFormOpen(false);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const res = deleteProduct(deleteTarget.id);
    if (!res.ok) {
      showToast(res.error || "Gagal menghapus produk", "error");
      return;
    }
    showToast(`Produk ${deleteTarget.name} dihapus`);
    setDeleteTarget(null);
  };

  const columns: Column<Product>[] = [
    {
      key: "product",
      header: "Produk",
      render: (p) => (
        <div className="flex items-center gap-3 min-w-[210px]">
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
      render: (p) => (
        <span className="text-xs text-[#4E5B69]">{p.variant}</span>
      ),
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
      render: (p) => {
        const avail = getAvailableStock(p.stock.bandung_kota);
        return (
          <span className="text-xs text-[#293442] whitespace-nowrap">
            <strong>{avail}</strong>{" "}
            <span className="text-[#6B7785]">
              ({p.stock.bandung_kota.physical} fisik)
            </span>
          </span>
        );
      },
    },
    {
      key: "majalaya",
      header: "Majalaya",
      render: (p) => {
        const avail = getAvailableStock(p.stock.majalaya);
        return (
          <span className="text-xs text-[#293442] whitespace-nowrap">
            <strong>{avail}</strong>{" "}
            <span className="text-[#6B7785]">
              ({p.stock.majalaya.physical} fisik)
            </span>
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (p) => <ProductStatusBadge status={p.status} />,
    },
    {
      key: "actions",
      header: "Aksi",
      headerClassName: "text-right",
      className: "text-right",
      render: (p) => (
        <div
          className="inline-flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDetailProduct(p)}
            aria-label={`Lihat ${p.name}`}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEdit(p)}
            aria-label={`Edit ${p.name}`}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(p)}
            aria-label={`Hapus ${p.name}`}
            className="text-[#D9534F] hover:bg-[#FBEFEE]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AppShell
      title="Produk"
      subtitle="Kelola katalog produk, gambar, varian, harga jual, dan stok per lokasi"
      breadcrumbs={[{ label: "Produk" }]}
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Tambah Produk
        </Button>
      }
    >
      {/* Pencarian & Filter */}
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
              ...categories.map((c) => ({ label: c, value: c })),
            ]}
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { label: "Semua Status", value: "all" },
              { label: "Aktif", value: "aktif" },
              { label: "Nonaktif", value: "nonaktif" },
            ]}
          />
        </div>
      </div>

      {/* Tabel Produk */}
      <DataTable
        data={filteredProducts}
        columns={columns}
        keyExtractor={(p) => p.id}
        onRowClick={(p) => setDetailProduct(p)}
        pageSize={8}
        emptyState={
          <EmptyState
            title="Tidak ada produk ditemukan"
            description="Coba ubah kata kunci pencarian atau filter kategori Anda."
            action={
              <Button onClick={openCreate} size="sm">
                <Plus className="h-3.5 w-3.5" />
                Tambah Produk
              </Button>
            }
          />
        }
      />

      {/* Modal Tambah / Edit Produk */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingProduct ? "Edit Produk" : "Tambah Produk Baru"}
        description={
          editingProduct
            ? "Perbarui informasi produk, harga, dan gambar."
            : "Lengkapi detail produk beserta gambar dan stok awal."
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="product-form">
              {editingProduct ? "Simpan Perubahan" : "Simpan Produk"}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSubmit} className="space-y-4">
          <FieldWrapper label="Gambar Produk">
            <ProductImageUpload
              value={form.imageUrl}
              onChange={(nextUrl) => setForm({ ...form, imageUrl: nextUrl })}
            />
          </FieldWrapper>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldWrapper label="Nama Produk" required error={errors.name}>
              <TextInput
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: HydraGlow Barrier Serum"
              />
            </FieldWrapper>

            <FieldWrapper label="Varian" required error={errors.variant}>
              <TextInput
                value={form.variant}
                onChange={(e) => setForm({ ...form, variant: e.target.value })}
                placeholder="Contoh: 30ml / Terracotta / Sage"
              />
            </FieldWrapper>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FieldWrapper label="SKU" required error={errors.sku}>
              <TextInput
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="Contoh: SKN-024"
              />
            </FieldWrapper>

            <FieldWrapper label="Kategori" required error={errors.category}>
              <SelectInput
                value={form.category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    category: e.target.value as ProductCategory,
                  })
                }
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectInput>
            </FieldWrapper>

            <FieldWrapper label="Status" required error={errors.status}>
              <SelectInput
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as ProductStatus,
                  })
                }
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
              </SelectInput>
            </FieldWrapper>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FieldWrapper
              label="Harga Modal (IDR)"
              required
              error={errors.costPrice}
            >
              <TextInput
                type="number"
                min={0}
                value={form.costPrice}
                onChange={(e) =>
                  setForm({ ...form, costPrice: e.target.value })
                }
                placeholder="85000"
              />
            </FieldWrapper>

            <FieldWrapper
              label="Harga Jual (IDR)"
              required
              error={errors.sellingPrice}
            >
              <TextInput
                type="number"
                min={1}
                value={form.sellingPrice}
                onChange={(e) =>
                  setForm({ ...form, sellingPrice: e.target.value })
                }
                placeholder="135000"
              />
            </FieldWrapper>

            <FieldWrapper
              label="Batas Stok Menipis"
              required
              error={errors.lowStockThreshold}
              hint="Per lokasi"
            >
              <TextInput
                type="number"
                min={0}
                value={form.lowStockThreshold}
                onChange={(e) =>
                  setForm({ ...form, lowStockThreshold: e.target.value })
                }
              />
            </FieldWrapper>
          </div>

          {!editingProduct && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3">
              <FieldWrapper
                label="Stok Awal — Bandung Kota"
                error={errors.initialBandungStock}
              >
                <TextInput
                  type="number"
                  min={0}
                  value={form.initialBandungStock}
                  onChange={(e) =>
                    setForm({ ...form, initialBandungStock: e.target.value })
                  }
                />
              </FieldWrapper>

              <FieldWrapper
                label="Stok Awal — Majalaya"
                error={errors.initialMajalayaStock}
              >
                <TextInput
                  type="number"
                  min={0}
                  value={form.initialMajalayaStock}
                  onChange={(e) =>
                    setForm({ ...form, initialMajalayaStock: e.target.value })
                  }
                />
              </FieldWrapper>
            </div>
          )}

          <FieldWrapper label="Deskripsi" error={errors.description}>
            <TextareaInput
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Catatan singkat tentang kemasan, bahan, atau kegunaan produk..."
            />
          </FieldWrapper>
        </form>
      </Modal>

      {/* Modal Detail Produk */}
      <Modal
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title={detailProduct?.name || "Detail Produk"}
        description={
          detailProduct
            ? `SKU: ${detailProduct.sku} • Varian: ${detailProduct.variant}`
            : undefined
        }
        size="lg"
        footer={
          detailProduct && (
            <>
              <Button
                variant="outline"
                onClick={() => setDetailProduct(null)}
              >
                Tutup
              </Button>
              <Button
                onClick={() => {
                  const target = detailProduct;
                  setDetailProduct(null);
                  openEdit(target);
                }}
              >
                <Edit2 className="h-3.5 w-3.5" />
                Edit Produk
              </Button>
            </>
          )
        }
      >
        {detailProduct && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
              <ProductImage
                src={detailProduct.imageUrl}
                alt={detailProduct.name}
                size="xl"
              />
              <div className="flex-1 space-y-3 w-full">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{detailProduct.category}</Badge>
                  <ProductStatusBadge status={detailProduct.status} />
                </div>

                {detailProduct.description && (
                  <p className="text-sm text-[#4E5B69] leading-relaxed">
                    {detailProduct.description}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md border border-[#DDE2E8] p-3">
                    <p className="text-xs text-[#6B7785]">Harga Modal</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#293442]">
                      {formatIDR(detailProduct.costPrice)}
                    </p>
                  </div>
                  <div className="rounded-md border border-[#DDE2E8] p-3">
                    <p className="text-xs text-[#6B7785]">Harga Jual</p>
                    <p className="mt-0.5 text-sm font-semibold text-[#4B8B70]">
                      {formatIDR(detailProduct.sellingPrice)}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-[#6B7785]">
                  Diperbarui {formatDateTime(detailProduct.updatedAt)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7785]">
                Rincian Stok per Lokasi
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(["bandung_kota", "majalaya"] as const).map((loc) => {
                  const s = detailProduct.stock[loc];
                  return (
                    <div
                      key={loc}
                      className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3"
                    >
                      <p className="text-xs font-semibold text-[#293442]">
                        {loc === "bandung_kota" ? "Bandung Kota" : "Majalaya"}
                      </p>
                      <div className="mt-2 flex justify-between text-xs">
                        <span className="text-[#6B7785]">Stok Fisik:</span>
                        <span className="font-medium text-[#293442]">
                          {s.physical}
                        </span>
                      </div>
                      <div className="mt-1 flex justify-between text-xs">
                        <span className="text-[#6B7785]">Stok Dipesan:</span>
                        <span className="font-medium text-[#D99A27]">
                          {s.reserved}
                        </span>
                      </div>
                      <div className="mt-1 flex justify-between text-xs border-t border-[#DDE2E8] pt-1">
                        <span className="text-[#6B7785]">Stok Tersedia:</span>
                        <span className="font-semibold text-[#27845D]">
                          {getAvailableStock(s)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Produk?"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus "${deleteTarget.name}" (${deleteTarget.sku}) dari katalog?`
            : ""
        }
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
      />
    </AppShell>
  );
}
