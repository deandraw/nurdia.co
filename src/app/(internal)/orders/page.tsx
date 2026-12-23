"use client";

import React, { useMemo, useState } from "react";
import { Eye, Plus } from "lucide-react";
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
  OrderStatusBadge,
  SourceBadge,
} from "@/components/domain/StatusBadges";
import { OrderItemRow, ProductImage } from "@/components/domain/ProductImage";
import { useToast } from "@/components/ui/Toast";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { canPerformAction } from "@/lib/auth/permissions";
import {
  LOCATIONS,
  LocationFilter,
  LocationId,
  ORDER_SOURCES,
  Order,
  OrderSource,
  OrderStatus,
} from "@/lib/types";
import { orderSchema } from "@/lib/validation/schemas";
import { formatDateTime, formatIDR } from "@/lib/utils/format";
import { getAvailableStock } from "@/lib/utils/inventory";

export default function OrdersPage() {
  const {
    activeAccountId,
    orders,
    customers,
    products,
    locationFilter,
    setLocationFilter,
    createOrder,
    updateOrderStatus,
  } = useAppStore();
  const { showToast } = useToast();

  const canManageOrders = canPerformAction(activeAccountId, "manage_orders");
  const canConfirmPickup = canPerformAction(activeAccountId, "confirm_pickup");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");

  const [createOpen, setCreateOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);

  const [customerId, setCustomerId] = useState(customers[0]?.id || "");
  const [source, setSource] = useState<OrderSource>("WhatsApp");
  const [pickupLocation, setPickupLocation] =
    useState<LocationId>("bandung_kota");
  const [productId, setProductId] = useState(products[0]?.id || "");
  const [quantity, setQuantity] = useState("1");
  const [initialStatus, setInitialStatus] = useState<
    "pending" | "processing" | "ready_for_pickup"
  >("ready_for_pickup");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (locationFilter !== "all" && o.pickupLocation !== locationFilter) {
        return false;
      }
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (sourceFilter !== "all" && o.source !== sourceFilter) return false;
      if (dateFilter === "today" && !o.createdAt.startsWith("2026-12-22")) {
        return false;
      }
      if (q) {
        const hit =
          o.orderCode.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [orders, locationFilter, statusFilter, sourceFilter, dateFilter, search]);

  const openCreate = () => {
    if (!canManageOrders) return;
    setCustomerId(customers[0]?.id || "");
    setProductId(products[0]?.id || "");
    setPickupLocation(
      locationFilter === "all" ? "bandung_kota" : locationFilter
    );
    setSource("WhatsApp");
    setQuantity("1");
    setInitialStatus("ready_for_pickup");
    setNotes("");
    setErrors({});
    setCreateOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = orderSchema.safeParse({
      customerId,
      source,
      pickupLocation,
      productId,
      quantity,
      status: initialStatus,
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

    const res = createOrder(parsed.data);
    if (!res.ok) {
      setErrors({ quantity: res.error || "Gagal membuat pesanan" });
      return;
    }

    showToast("Pesanan berhasil dibuat dan stok direservasi");
    setCreateOpen(false);
  };

  const handleStatusChange = (order: Order, nextStatus: OrderStatus) => {
    const res = updateOrderStatus(order.id, nextStatus);
    if (!res.ok) {
      showToast(res.error || "Gagal memperbarui status", "error");
      return;
    }
    showToast(`Status pesanan ${order.orderCode} diperbarui`);
    setDetailOrder(null);
  };

  const selectedProduct = products.find((p) => p.id === productId);
  const selectedAvailable = selectedProduct
    ? getAvailableStock(selectedProduct.stock[pickupLocation])
    : 0;

  const columns: Column<Order>[] = [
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
      header: "Pelanggan",
      render: (o) => (
        <div>
          <p className="font-medium text-[#293442]">{o.customerName}</p>
          <p className="text-xs text-[#6B7785]">{o.customerPhone}</p>
        </div>
      ),
    },
    {
      key: "items",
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
              <p className="text-[11px] text-[#6B7785]">
                {o.items.length > 1
                  ? `+${o.items.length - 1} produk lainnya`
                  : first.variant}
              </p>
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
    <AppShell
      title={canManageOrders ? "Pesanan" : "Daftar Pesanan"}
      subtitle={
        canManageOrders
          ? "Kelola pesanan dari WhatsApp, Instagram, Facebook, dan pembelian langsung"
          : "Lihat daftar dan rincian barang pesanan untuk persiapan operasional"
      }
      breadcrumbs={[{ label: "Pesanan" }]}
      actions={
        canManageOrders ? (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Tambah Pesanan
          </Button>
        ) : undefined
      }
    >
      {/* Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Cari kode pesanan atau nama pelanggan..."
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
            label="Tanggal"
            value={dateFilter}
            onChange={setDateFilter}
            options={[
              { label: "Semua Tanggal", value: "all" },
              { label: "Hari Ini", value: "today" },
            ]}
          />
          {canManageOrders && (
            <FilterDropdown
              label="Saluran"
              value={sourceFilter}
              onChange={setSourceFilter}
              options={[
                { label: "Semua Saluran", value: "all" },
                ...ORDER_SOURCES.map((s) => ({ label: s, value: s })),
              ]}
            />
          )}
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
              { label: "Dibatalkan", value: "cancelled" },
            ]}
          />
        </div>
      </div>

      {/* Tabel Pesanan */}
      <DataTable
        data={filteredOrders}
        columns={columns}
        keyExtractor={(o) => o.id}
        onRowClick={(o) => setDetailOrder(o)}
        emptyState={
          <EmptyState
            title="Tidak ada pesanan ditemukan"
            description="Coba ubah filter pencarian atau buat pesanan baru."
            action={
              canManageOrders ? (
                <Button onClick={openCreate} size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Pesanan
                </Button>
              ) : undefined
            }
          />
        }
      />

      {/* Modal Tambah Pesanan (Khusus Nabila) */}
      {canManageOrders && (
        <Modal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          title="Tambah Pesanan Baru"
          description="Stok di lokasi pengambilan akan otomatis direservasi."
          size="lg"
          footer={
            <>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Batal
              </Button>
              <Button type="submit" form="create-order-form">
                Simpan Pesanan
              </Button>
            </>
          }
        >
          <form
            id="create-order-form"
            onSubmit={handleCreateSubmit}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldWrapper
                label="Pelanggan"
                required
                error={errors.customerId}
              >
                <SelectInput
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </SelectInput>
              </FieldWrapper>

              <FieldWrapper
                label="Saluran Pesanan"
                required
                error={errors.source}
              >
                <SelectInput
                  value={source}
                  onChange={(e) => setSource(e.target.value as OrderSource)}
                >
                  {ORDER_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </SelectInput>
              </FieldWrapper>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldWrapper
                label="Lokasi Pengambilan"
                required
                error={errors.pickupLocation}
              >
                <SelectInput
                  value={pickupLocation}
                  onChange={(e) =>
                    setPickupLocation(e.target.value as LocationId)
                  }
                >
                  <option value="bandung_kota">Bandung Kota</option>
                  <option value="majalaya">Majalaya</option>
                </SelectInput>
              </FieldWrapper>

              <FieldWrapper label="Status Awal" required error={errors.status}>
                <SelectInput
                  value={initialStatus}
                  onChange={(e) =>
                    setInitialStatus(
                      e.target.value as
                        | "pending"
                        | "processing"
                        | "ready_for_pickup"
                    )
                  }
                >
                  <option value="ready_for_pickup">Siap Diambil</option>
                  <option value="processing">Diproses</option>
                  <option value="pending">Menunggu</option>
                </SelectInput>
              </FieldWrapper>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <FieldWrapper label="Produk" required error={errors.productId}>
                  <SelectInput
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name} ({p.variant}) —{" "}
                        {formatIDR(p.sellingPrice)}
                      </option>
                    ))}
                  </SelectInput>
                </FieldWrapper>
              </div>

              <FieldWrapper
                label="Jumlah"
                required
                error={errors.quantity}
                hint={`Tersedia ${selectedAvailable} di ${LOCATIONS[pickupLocation].shortName}`}
              >
                <TextInput
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </FieldWrapper>
            </div>

            <FieldWrapper label="Catatan Pesanan" error={errors.notes}>
              <TextareaInput
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Jam pengambilan, permintaan bungkus kado, atau catatan pembayaran..."
              />
            </FieldWrapper>
          </form>
        </Modal>
      )}

      {/* Modal Detail Pesanan */}
      <Modal
        open={Boolean(detailOrder)}
        onClose={() => setDetailOrder(null)}
        title={
          detailOrder ? `Pesanan ${detailOrder.orderCode}` : "Detail Pesanan"
        }
        description={
          detailOrder
            ? `Dibuat ${formatDateTime(detailOrder.createdAt)}`
            : undefined
        }
        size="md"
        footer={
          detailOrder && (
            <>
              {canManageOrders &&
                (detailOrder.status === "pending" ||
                  detailOrder.status === "processing" ||
                  detailOrder.status === "ready_for_pickup") && (
                  <Button
                    variant="danger"
                    onClick={() => setCancelTarget(detailOrder)}
                  >
                    Batalkan Pesanan
                  </Button>
                )}
              {(detailOrder.status === "pending" ||
                detailOrder.status === "processing") && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    handleStatusChange(detailOrder, "ready_for_pickup")
                  }
                >
                  Tandai Siap Diambil
                </Button>
              )}
              {canConfirmPickup &&
                detailOrder.status === "ready_for_pickup" && (
                  <Button
                    onClick={() => handleStatusChange(detailOrder, "completed")}
                  >
                    Konfirmasi Pengambilan
                  </Button>
                )}
              <Button variant="outline" onClick={() => setDetailOrder(null)}>
                Tutup
              </Button>
            </>
          )
        }
      >
        {detailOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={detailOrder.status} />
              <LocationBadge location={detailOrder.pickupLocation} />
              <SourceBadge source={detailOrder.source} />
            </div>

            <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3 text-xs space-y-1">
              <p className="font-semibold text-[#293442]">
                {detailOrder.customerName}
              </p>
              <p className="text-[#6B7785]">
                Telepon: {detailOrder.customerPhone}
              </p>
              {detailOrder.notes && (
                <p className="text-[#4E5B69] pt-1 border-t border-[#DDE2E8]">
                  Catatan: {detailOrder.notes}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7785]">
                Daftar Barang
              </p>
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
                  <span>Total Pesanan</span>
                  <span className="text-[#4B8B70]">
                    {formatIDR(detailOrder.totalAmount)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) handleStatusChange(cancelTarget, "cancelled");
        }}
        title="Batalkan Pesanan?"
        message={
          cancelTarget
            ? `Batalkan pesanan ${cancelTarget.orderCode} atas nama ${cancelTarget.customerName}? Stok yang sudah direservasi akan dikembalikan.`
            : ""
        }
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        variant="danger"
      />
    </AppShell>
  );
}
