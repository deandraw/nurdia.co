"use client";

import React, { useMemo, useState } from "react";
import { Edit2, Eye, MapPin, Phone, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/SearchInput";
import { Column, DataTable } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  FieldWrapper,
  TextareaInput,
  TextInput,
} from "@/components/ui/FormFields";
import { OrderStatusBadge } from "@/components/domain/StatusBadges";
import { useToast } from "@/components/ui/Toast";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { Customer } from "@/lib/types";
import { customerSchema } from "@/lib/validation/schemas";
import { formatDate, formatIDR } from "@/lib/utils/format";

export default function CustomersPage() {
  const { customers, orders, addCustomer, updateCustomer, deleteCustomer } =
    useAppStore();
  const { showToast } = useToast();

  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const getCustomerOrders = (customerId: string) =>
    orders.filter((o) => o.customerId === customerId);

  const openCreate = () => {
    setEditingCustomer(null);
    setName("");
    setPhone("");
    setAddress("");
    setNotes("");
    setErrors({});
    setFormOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditingCustomer(c);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setNotes(c.notes || "");
    setErrors({});
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = customerSchema.safeParse({ name, phone, address, notes });
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => {
        const key = String(issue.path[0] || "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }

    const res = editingCustomer
      ? updateCustomer(editingCustomer.id, parsed.data)
      : addCustomer(parsed.data);

    if (!res.ok) {
      showToast(res.error || "Gagal menyimpan pelanggan", "error");
      return;
    }

    showToast(
      editingCustomer
        ? `Data pelanggan ${parsed.data.name} diperbarui`
        : `Pelanggan ${parsed.data.name} ditambahkan`
    );
    setFormOpen(false);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const res = deleteCustomer(deleteTarget.id);
    if (!res.ok) {
      showToast(res.error || "Gagal menghapus pelanggan", "error");
      return;
    }
    showToast(`Pelanggan ${deleteTarget.name} dihapus`);
    setDeleteTarget(null);
  };

  const columns: Column<Customer>[] = [
    {
      key: "name",
      header: "Pelanggan",
      render: (c) => (
        <div>
          <p className="font-medium text-[#293442]">{c.name}</p>
          <p className="text-xs text-[#6B7785]">
            Sejak {formatDate(c.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Nomor Telepon",
      render: (c) => (
        <span className="text-xs font-mono text-[#293442] whitespace-nowrap">
          {c.phone}
        </span>
      ),
    },
    {
      key: "address",
      header: "Alamat",
      render: (c) => (
        <span className="text-xs text-[#4E5B69] line-clamp-1 max-w-xs">
          {c.address}
        </span>
      ),
    },
    {
      key: "orders",
      header: "Jumlah Pesanan",
      render: (c) => {
        const count = getCustomerOrders(c.id).length;
        return (
          <span className="text-xs font-medium text-[#293442]">
            {count} pesanan
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Aksi",
      headerClassName: "text-right",
      className: "text-right",
      render: (c) => (
        <div
          className="inline-flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelectedCustomer(c)}
            aria-label={`Lihat ${c.name}`}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEdit(c)}
            aria-label={`Edit ${c.name}`}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(c)}
            aria-label={`Hapus ${c.name}`}
            className="text-[#D9534F] hover:bg-[#FBEFEE]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const customerOrders = selectedCustomer
    ? getCustomerOrders(selectedCustomer.id)
    : [];

  return (
    <AppShell
      title="Pelanggan"
      subtitle="Daftar pelanggan, kontak WhatsApp, alamat, dan riwayat pesanan"
      breadcrumbs={[{ label: "Pelanggan" }]}
      actions={
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Tambah Pelanggan
        </Button>
      }
    >
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Cari nama, nomor telepon, atau alamat..."
        className="w-full sm:max-w-xs"
      />

      <DataTable
        data={filteredCustomers}
        columns={columns}
        keyExtractor={(c) => c.id}
        onRowClick={(c) => setSelectedCustomer(c)}
        emptyState={
          <EmptyState
            title="Tidak ada pelanggan ditemukan"
            description="Tambahkan pelanggan baru atau ubah kata kunci pencarian."
          />
        }
      />

      {/* Modal Tambah / Edit Pelanggan */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCustomer ? "Edit Pelanggan" : "Tambah Pelanggan Baru"}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
            <Button type="submit" form="customer-form">
              {editingCustomer ? "Simpan Perubahan" : "Simpan Pelanggan"}
            </Button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleSubmit} className="space-y-4">
          <FieldWrapper label="Nama Lengkap" required error={errors.name}>
            <TextInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Siti Rahmawati"
            />
          </FieldWrapper>

          <FieldWrapper label="Nomor Telepon / WA" required error={errors.phone}>
            <TextInput
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Contoh: 0812-3456-7890"
            />
          </FieldWrapper>

          <FieldWrapper label="Alamat" required error={errors.address}>
            <TextareaInput
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Nama jalan, RT/RW, kecamatan..."
            />
          </FieldWrapper>

          <FieldWrapper label="Catatan" error={errors.notes}>
            <TextInput
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lokasi pengambilan favorit atau saluran pesan"
            />
          </FieldWrapper>
        </form>
      </Modal>

      {/* Modal Detail Pelanggan */}
      <Modal
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.name || "Detail Pelanggan"}
        size="md"
        footer={
          selectedCustomer && (
            <>
              <Button
                variant="outline"
                onClick={() => setSelectedCustomer(null)}
              >
                Tutup
              </Button>
              <Button
                onClick={() => {
                  const target = selectedCustomer;
                  setSelectedCustomer(null);
                  openEdit(target);
                }}
              >
                <Edit2 className="h-3.5 w-3.5" />
                Edit Data
              </Button>
            </>
          )
        }
      >
        {selectedCustomer && (
          <div className="space-y-4">
            <div className="rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3 space-y-1.5 text-xs">
              <p className="flex items-center gap-2 text-[#293442]">
                <Phone className="h-3.5 w-3.5 text-[#4B8B70]" />
                {selectedCustomer.phone}
              </p>
              <p className="flex items-start gap-2 text-[#4E5B69]">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#4B8B70] mt-0.5" />
                {selectedCustomer.address}
              </p>
              {selectedCustomer.notes && (
                <p className="text-[#6B7785] pt-1 border-t border-[#DDE2E8]">
                  {selectedCustomer.notes}
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#6B7785]">
                Riwayat Pesanan ({customerOrders.length})
              </p>
              {customerOrders.length === 0 ? (
                <p className="text-xs text-[#6B7785] py-4 text-center border border-[#DDE2E8] rounded-md">
                  Belum ada riwayat pesanan untuk pelanggan ini.
                </p>
              ) : (
                <div className="divide-y divide-[#DDE2E8] rounded-md border border-[#DDE2E8]">
                  {customerOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#293442]">
                          {o.orderCode}
                        </p>
                        <p className="text-[#6B7785]">
                          {o.source} • {formatDate(o.createdAt)}
                        </p>
                      </div>
                      <div className="text-right space-y-1">
                        <p className="font-semibold text-[#293442]">
                          {formatIDR(o.totalAmount)}
                        </p>
                        <OrderStatusBadge status={o.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Pelanggan?"
        message={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus data pelanggan "${deleteTarget.name}"?`
            : ""
        }
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
      />
    </AppShell>
  );
}
