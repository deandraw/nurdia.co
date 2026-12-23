"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Crown, LogOut, MapPin, Menu, Users } from "lucide-react";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { LOCATIONS, LocationFilter } from "@/lib/types";
import { FilterDropdown } from "@/components/ui/FilterDropdown";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const router = useRouter();
  const {
    activeAccount,
    activeAccountId,
    logout,
    locationFilter,
    setLocationFilter,
  } = useAppStore();

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const handleConfirmLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#E9EDF1] bg-white px-4 lg:px-6">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="rounded-md border border-[#DDE2E8] p-1.5 text-[#293442] hover:bg-[#F8F9FA] lg:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>

          <span className="text-sm font-semibold text-[#24364B] lg:hidden truncate">
            nurdia.co
          </span>

          <p className="hidden xl:block text-xs text-[#6B7785] truncate">
            Kelola Produk. Pantau Stok. Permudah Pesanan.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Global location switcher (Owner) or fixed operational location */}
          <div className="hidden sm:flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#4B8B70]" />
            {activeAccount?.operationalLocation ? (
              <Badge tone="info">
                {LOCATIONS[activeAccount.operationalLocation].name}
              </Badge>
            ) : (
              <FilterDropdown
                value={locationFilter}
                onChange={(val) => setLocationFilter(val as LocationFilter)}
                options={[
                  { label: "Semua Lokasi", value: "all" },
                  { label: "Bandung Kota", value: "bandung_kota" },
                  { label: "Majalaya", value: "majalaya" },
                ]}
                className="w-[145px]"
              />
            )}
          </div>

          {/* Active account indicator + Keluar */}
          {activeAccount && (
            <div className="flex items-center gap-2 border-l border-[#E9EDF1] pl-2 sm:pl-3">
              <div className="flex items-center gap-1.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EDF2F7] text-[#24364B]">
                  {activeAccountId === "nabila" ? (
                    <Crown className="h-3.5 w-3.5" />
                  ) : (
                    <Users className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="hidden md:block leading-tight">
                  <p className="text-xs font-semibold text-[#293442]">
                    {activeAccount.name}
                  </p>
                  <p className="text-[10px] text-[#6B7785]">
                    {activeAccount.roleLabel}
                  </p>
                </div>
                <Badge
                  tone={activeAccountId === "nabila" ? "primary" : "info"}
                  className="md:hidden"
                >
                  {activeAccount.name}
                </Badge>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setLogoutConfirmOpen(true)}
                title="Keluar dari akun"
              >
                <LogOut className="h-3.5 w-3.5 text-[#6B7785]" />
                <span className="hidden sm:inline">Keluar</span>
              </Button>
            </div>
          )}
        </div>
      </header>

      <ConfirmDialog
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={handleConfirmLogout}
        title="Keluar dari Akun?"
        message="Apakah Anda yakin ingin keluar dari nurdia.co? Anda harus masuk kembali untuk melanjutkan."
        cancelLabel="Batal"
        confirmLabel="Ya, Keluar"
        variant="danger"
      />
    </>
  );
}
