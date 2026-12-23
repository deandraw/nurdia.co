"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { BreadcrumbItem, Breadcrumbs } from "./Breadcrumbs";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { canAccessRoute } from "@/lib/auth/permissions";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button } from "@/components/ui/Button";

interface AppShellProps {
  title: string;
  subtitle?: string;
  breadcrumbs: BreadcrumbItem[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  title,
  subtitle,
  breadcrumbs,
  actions,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeAccountId, activeAccount, authReady, profileError, logout } =
    useAppStore();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (authReady && !activeAccountId && !profileError) {
      router.replace("/login");
    }
  }, [authReady, activeAccountId, profileError, router]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F3F5F7] p-4">
        <div className="w-full max-w-sm">
          <LoadingState label="Memeriksa sesi autentikasi..." />
        </div>
      </div>
    );
  }

  if (profileError || !activeAccountId || !activeAccount) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F3F5F7] p-4">
        <div className="w-full max-w-md rounded-lg border border-[#DDE2E8] bg-white p-6 text-center space-y-3">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FBEFEE] text-[#D9534F]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold text-[#293442]">
            Akses Akun Tidak Tersedia
          </h1>
          <p className="text-xs text-[#6B7785] leading-relaxed">
            {profileError ||
              "Sesi tidak aktif atau profil pengguna belum terdaftar. Silakan masuk kembali."}
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await logout();
                router.replace("/login");
              }}
            >
              Kembali ke Halaman Masuk
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const allowed = canAccessRoute(activeAccountId, pathname);

  return (
    <div className="flex min-h-screen w-full bg-[#F3F5F7] text-[#293442]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileOpen(true)} />

        <main className="flex-1 px-4 py-5 lg:px-6 lg:py-6">
          <div className="mx-auto max-w-7xl space-y-5">
            {!allowed ? (
              <div className="mx-auto max-w-md rounded-lg border border-[#DDE2E8] bg-white p-6 text-center space-y-3">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FBEFEE] text-[#D9534F]">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <h1 className="text-base font-semibold text-[#293442]">
                  Akses Terbatas
                </h1>
                <p className="text-xs text-[#6B7785] leading-relaxed">
                  Halaman ini hanya tersedia untuk akun Owner (Nabila). Akun
                  Dindin Fam hanya memiliki akses operasional.
                </p>
                <div className="pt-2">
                  <Link href="/dashboard">
                    <Button size="sm">Kembali ke Dasbor</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Breadcrumbs items={breadcrumbs} />
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h1 className="text-xl font-semibold tracking-tight text-[#293442]">
                        {title}
                      </h1>
                      {subtitle && (
                        <p className="mt-0.5 text-sm text-[#6B7785]">
                          {subtitle}
                        </p>
                      )}
                    </div>
                    {actions && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {actions}
                      </div>
                    )}
                  </div>
                </div>

                {children}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
