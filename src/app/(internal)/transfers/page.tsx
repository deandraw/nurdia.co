"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  FieldWrapper,
  SelectInput,
  TextareaInput,
  TextInput,
} from "@/components/ui/FormFields";
import {
  LocationBadge,
  TransferStatusBadge,
} from "@/components/domain/StatusBadges";
import { ProductImage } from "@/components/domain/ProductImage";
import { useToast } from "@/components/ui/Toast";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { canPerformAction } from "@/lib/auth/permissions";
import { LOCATIONS, LocationId, StockTransfer } from "@/lib/types";
import { transferSchema } from "@/lib/validation/schemas";
import { formatDateTime } from "@/lib/utils/format";
import { getAvailableStock, getOtherLocation } from "@/lib/utils/inventory";

export default function TransfersPage() {
  const {
    activeAccountId,
    transfers,
    products,
    createTransfer,
    receiveTransfer,
  } = useAppStore();
  const { showToast } = useToast();

  const canCreate = canPerformAction(activeAccountId, "create_transfer");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [receiveTarget, setReceiveTarget] = useState<StockTransfer | null>(
    null
  );

  const [sourceLocation, setSourceLocation] =
    useState<LocationId>("bandung_kota");
  const [destinationLocation, setDestinationLocation] =
    useState<LocationId>("majalaya");
  const [productId, setProductId] = useState(products[0]?.id || "");
  const [quantity, setQuantity] = useState("1");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredTransfers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (q) {
        const hit =
          t.transferCode.toLowerCase().includes(q) ||
          t.items.some(
            (i) =>
              i.productName.toLowerCase().includes(q) ||
              i.sku.toLowerCase().includes(q)
          );
        if (!hit) return false;
      }
      return true;
    });
  }, [transfers, statusFilter, search]);

  const selectedProduct = products.find((p) => p.id === productId);
  const availableAtSource = selectedProduct
    ? getAvailableStock(selectedProduct.stock[sourceLocation])
    : 0;

  const handleSourceChange = (loc: LocationId) => {
    setSourceLocation(loc);
    setDestinationLocation(getOtherLocation(loc));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = transferSchema.safeParse({
      sourceLocation,
      destinationLocation,
      productId,
      quantity,
      notes,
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

    const res = createTransfer(parsed.data);
    if (!res.ok) {
      setErrors({ quantity: res.error || "Gagal membuat transfer" });
      return;
    }

    showToast("Transfer stok dikirim (status: Dalam Perjalanan)");
    setCreateOpen(false);
    setNotes("");
    setQuantity("1");
    setErrors({});
  };

  const handleReceive = () => {
    if (!receiveTarget) return;
    const res = receiveTransfer(receiveTarget.id);
    if (!res.ok) {
      showToast(res.error || "Gagal mengonfirmasi penerimaan", "error");
      return;
    }
    showToast(
      `Transfer ${receiveTarget.transferCode} diterima di ${
        LOCATIONS[receiveTarget.destinationLocation].name
      }`
    );
    setReceiveTarget(null);
  };

  const columns: Column<StockTransfer>[] = [
    {
      key: "code",
      header: "Kode Transfer",
      render: (t) => (
        <div>
          <p className="font-semibold text-[#293442] whitespace-nowrap">
            {t.transferCode}
          </p>
          <p className="text-[11px] text-[#6B7785]">
            {formatDateTime(t.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "route",
      header: "Rute Lokasi",
      render: (t) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <LocationBadge location={t.sourceLocation} />
          <ArrowRight className="h-3.5 w-3.5 text-[#6B7785]" />
          <LocationBadge location={t.destinationLocation} />
        </div>
      ),
    },
    {
      key: "items",
      header: "Produk Ditransfer",
      render: (t) => (
        <div className="space-y-1.5">
          {t.items.map((i) => (
            <div key={i.productId} className="flex items-center gap-2.5">
              <ProductImage src={i.imageUrl} alt={i.productName} size="xs" />
              <div className="text-xs">
                <p className="font-medium text-[#293442]">
                  <span className="font-semibold text-[#4B8B70]">
                    {i.quantity}x
                  </span>{" "}
                  {i.productName}
                </p>
                <p className="text-[11px] text-[#6B7785]">{i.variant}</p>
              </div>
            </div>
          ))}
          {t.notes && <p className="text-[11px] text-[#6B7785]">{t.notes}</p>}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (t) => <TransferStatusBadge status={t.status} />,
    },
    {
      key: "action",
      header: "Aksi",
      headerClassName: "text-right",
      className: "text-right",
      render: (t) => {
        const canReceiveThis = canPerformAction(
          activeAccountId,
          "receive_transfer",
          { destinationLocation: t.destinationLocation }
        );
        if (t.status === "in_transit" && canReceiveThis) {
          return (
            <Button size="sm" onClick={() => setReceiveTarget(t)}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Konfirmasi Terima
            </Button>
          );
        }
        return (
          <span className="text-xs text-[#6B7785]">
            {t.receivedAt ? formatDateTime(t.receivedAt) : "Dalam Perjalanan"}
          </span>
        );
      },
    },
  ];

  return (
    <AppShell
      title="Transfer Stok"
      subtitle="Pemindahan barang antar lokasi Bandung Kota dan Majalaya dengan konfirmasi penerimaan"
      breadcrumbs={[{ label: "Transfer Stok" }]}
      actions={
        canCreate ? (
          <Button
            onClick={() => {
              setProductId(products[0]?.id || "");
              setErrors({});
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Buat Transfer
          </Button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari kode transfer atau nama produk..."
          className="w-full sm:max-w-xs"
        />
        <FilterDropdown
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { label: "Semua Status", value: "all" },
            { label: "Menunggu", value: "pending" },
            { label: "Dalam Perjalanan", value: "in_transit" },
            { label: "Diterima", value: "received" },
          ]}
        />
      </div>

      <DataTable
        data={filteredTransfers}
        columns={columns}
        keyExtractor={(t) => t.id}
        emptyState={
          <EmptyState
            title="Tidak ada data transfer stok"
            description="Buat transfer stok baru untuk memindahkan barang antar lokasi."
          />
        }
      />

      {/* Modal Buat Transfer */}
      {canCreate && (
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Buat Transfer Stok"
          description="Stok lokasi asal berkurang dan lokasi tujuan bertambah setelah diterima."
          size="md"
          footer={
            <>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" form="transfer-form">
                Kirim Transfer
              </Button>
            </>
          }
        >
          <form
            id="transfer-form"
            onSubmit={handleCreate}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldWrapper
                label="Lokasi Asal"
                required
                error={errors.sourceLocation}
              >
                <SelectInput
                  value={sourceLocation}
                  onChange={(e) =>
                    handleSourceChange(e.target.value as LocationId)
                  }
                >
                  <option value="bandung_kota">Bandung Kota</option>
                  <option value="majalaya">Majalaya</option>
                </SelectInput>
              </FieldWrapper>

              <FieldWrapper
                label="Lokasi Tujuan"
                required
                error={errors.destinationLocation}
              >
                <SelectInput
                  value={destinationLocation}
                  onChange={(e) =>
                    setDestinationLocation(e.target.value as LocationId)
                  }
                >
                  <option value="bandung_kota">Bandung Kota</option>
                  <option value="majalaya">Majalaya</option>
                </SelectInput>
              </FieldWrapper>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <FieldWrapper
                  label="Produk"
                  required
                  error={errors.productId}
                >
                  <SelectInput
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name} ({p.variant})
                      </option>
                    ))}
                  </SelectInput>
                </FieldWrapper>
              </div>

              <FieldWrapper
                label="Jumlah"
                required
                error={errors.quantity}
                hint={`Tersedia ${availableAtSource} di lokasi asal`}
              >
                <TextInput
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </FieldWrapper>
            </div>

            <FieldWrapper label="Catatan" error={errors.notes}>
              <TextareaInput
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Dikirim via kurir keluarga, perkiraan tiba sore ini"
              />
            </FieldWrapper>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        onConfirm={handleReceive}
        title="Konfirmasi Penerimaan Transfer"
        message={
          receiveTarget
            ? `Konfirmasi bahwa kiriman ${receiveTarget.transferCode} telah tiba di ${
                LOCATIONS[receiveTarget.destinationLocation].name
              }? Stok tujuan akan langsung bertambah.`
            : ""
        }
        confirmLabel="Ya, Barang Diterima"
        cancelLabel="Batal"
      />
    </AppShell>
  );
}
