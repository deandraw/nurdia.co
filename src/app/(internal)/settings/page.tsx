"use client";

import React, { useState } from "react";
import { Crown, MapPin, Save, Tag, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { FieldWrapper, TextInput } from "@/components/ui/FormFields";
import { useToast } from "@/components/ui/Toast";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { ACCOUNTS } from "@/lib/auth/permissions";
import { LOCATIONS } from "@/lib/types";

export default function SettingsPage() {
  const { settings, categories, updateSettings } = useAppStore();
  const { showToast } = useToast();

  const [tagline, setTagline] = useState(settings.tagline);
  const [ownerName, setOwnerName] = useState(settings.ownerName);
  const [whatsappAdmin, setWhatsappAdmin] = useState(settings.whatsappAdmin);
  const [defaultThreshold, setDefaultThreshold] = useState(
    String(settings.defaultLowStockThreshold)
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = updateSettings({
      ...settings,
      tagline: tagline.trim() || settings.tagline,
      ownerName: ownerName.trim() || settings.ownerName,
      whatsappAdmin: whatsappAdmin.trim() || settings.whatsappAdmin,
      defaultLowStockThreshold: Math.max(0, Number(defaultThreshold) || 0),
    });
    if (!res.ok) {
      showToast(res.error || "Gagal menyimpan pengaturan", "error");
      return;
    }
    showToast("Pengaturan simulasi berhasil disimpan");
  };

  return (
    <AppShell
      title="Pengaturan"
      subtitle="Pengaturan aplikasi, informasi bisnis, lokasi, kategori, dan akun pengguna (Simulasi)"
      breadcrumbs={[{ label: "Pengaturan" }]}
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Informasi Aplikasi & Bisnis */}
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4 space-y-4">
          <div className="border-b border-[#DDE2E8] pb-3">
            <h2 className="text-sm font-semibold text-[#293442]">
              Informasi Aplikasi & Bisnis
            </h2>
            <p className="text-xs text-[#6B7785]">
              Identitas sistem nurdia.co (simulasi lokal).
            </p>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <FieldWrapper label="Nama Aplikasi">
              <TextInput value={settings.appName} disabled />
            </FieldWrapper>

            <FieldWrapper label="Tagline">
              <TextInput
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </FieldWrapper>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FieldWrapper label="Nama Pemilik">
                <TextInput
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                />
              </FieldWrapper>
              <FieldWrapper label="WhatsApp Admin">
                <TextInput
                  value={whatsappAdmin}
                  onChange={(e) => setWhatsappAdmin(e.target.value)}
                />
              </FieldWrapper>
            </div>

            <FieldWrapper label="Batas Default Stok Menipis">
              <TextInput
                type="number"
                min={0}
                value={defaultThreshold}
                onChange={(e) => setDefaultThreshold(e.target.value)}
              />
            </FieldWrapper>

            <div className="pt-1">
              <Button type="submit">
                <Save className="h-4 w-4" />
                Simpan Pengaturan
              </Button>
            </div>
          </form>
        </section>

        {/* Pengelolaan Akun Pengguna */}
        <section className="rounded-lg border border-[#DDE2E8] bg-white p-4 space-y-4">
          <div className="border-b border-[#DDE2E8] pb-3">
            <h2 className="text-sm font-semibold text-[#293442]">
              Pengelolaan Akun Pengguna
            </h2>
            <p className="text-xs text-[#6B7785]">
              Sistem hanya menggunakan dua akun tetap untuk keluarga.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3 rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#EDF2F7] text-[#4B8B70]">
                  <Crown className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#293442]">
                    {ACCOUNTS.nabila.name}
                  </p>
                  <p className="text-xs text-[#6B7785]">
                    {ACCOUNTS.nabila.description}
                  </p>
                </div>
              </div>
              <Badge tone="primary">{ACCOUNTS.nabila.roleLabel}</Badge>
            </div>

            <div className="flex items-start justify-between gap-3 rounded-md border border-[#DDE2E8] bg-[#F8F9FA] p-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#EEF4FA] text-[#2B5D8F]">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#293442]">
                    {ACCOUNTS.dindin_fam.name}
                  </p>
                  <p className="text-xs text-[#6B7785]">
                    {ACCOUNTS.dindin_fam.description} Lokasi operasional:
                    Majalaya.
                  </p>
                </div>
              </div>
              <Badge tone="info">{ACCOUNTS.dindin_fam.roleLabel}</Badge>
            </div>
          </div>

          <div className="border-t border-[#DDE2E8] pt-4 space-y-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#6B7785]">
              <MapPin className="h-3.5 w-3.5 text-[#4B8B70]" />
              Lokasi Operasional
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(["bandung_kota", "majalaya"] as const).map((id) => (
                <div
                  key={id}
                  className="rounded-md border border-[#DDE2E8] p-2.5 text-xs"
                >
                  <p className="font-semibold text-[#293442]">
                    {LOCATIONS[id].name}
                  </p>
                  <p className="text-[#6B7785] mt-0.5">
                    {LOCATIONS[id].address}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[#DDE2E8] pt-4 space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#6B7785]">
              <Tag className="h-3.5 w-3.5 text-[#4B8B70]" />
              Kategori Produk Aktif
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <Badge key={cat} tone="neutral">
                  {cat}
                </Badge>
              ))}
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
