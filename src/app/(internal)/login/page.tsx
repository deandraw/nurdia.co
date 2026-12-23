"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Lock, LogIn, LogOut, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/lib/store/AppStoreContext";
import { Button } from "@/components/ui/Button";
import { FieldWrapper, TextInput } from "@/components/ui/FormFields";
import { LoadingState } from "@/components/ui/LoadingState";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const {
    activeAccountId,
    authReady,
    authEmail,
    profileError,
    refreshAuth,
    logout,
  } = useAppStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const urlProfileMissing = searchParams.get("error") === "profile_missing";

  useEffect(() => {
    if (authReady && activeAccountId) {
      router.replace("/dashboard");
    }
  }, [authReady, activeAccountId, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setFormError("Email dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setFormError(
          error.message === "Invalid login credentials"
            ? "Email atau kata sandi salah."
            : "Gagal masuk. Periksa email dan kata sandi Anda."
        );
        return;
      }

      await refreshAuth();
    } catch {
      setFormError("Terjadi gangguan saat menghubungi layanan autentikasi.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <div className="w-full max-w-md">
        <LoadingState label="Memeriksa sesi masuk..." />
      </div>
    );
  }

  const effectiveProfileError =
    profileError ||
    (urlProfileMissing
      ? "Profil akun Anda tidak ditemukan atau belum lengkap. Hubungi Owner."
      : null);

  return (
    <div className="w-full max-w-md space-y-6">
      {/* Brand Header */}
      <div className="text-center space-y-2">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#24364B] text-base font-bold text-white">
          N
        </div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#4B8B70]">
          nurdia.co — Reseller Management System
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-[#293442]">
          Masuk ke nurdia.co
        </h1>
        <p className="text-sm text-[#6B7785]">
          Masuk dengan akun internal Anda untuk melanjutkan.
        </p>
      </div>

      {/* Missing / Invalid Profile State */}
      {effectiveProfileError && (
        <div className="rounded-lg border border-[#F1C7C5] bg-[#FBEFEE] p-4 space-y-3">
          <div className="flex items-start gap-2.5 text-xs text-[#D9534F]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">Akses Akun Ditolak</p>
              <p className="leading-relaxed">{effectiveProfileError}</p>
              {authEmail && (
                <p className="text-[11px] text-[#6B7785]">
                  Akun terautentikasi: {authEmail}
                </p>
              )}
            </div>
          </div>
          {authEmail && (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={async () => {
                await logout();
                router.replace("/login");
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar dari Sesi Ini
            </Button>
          )}
        </div>
      )}

      {/* Email / Password Login Card */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-[#DDE2E8] bg-white p-6 space-y-4"
      >
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[#F1C7C5] bg-[#FBEFEE] px-3 py-2.5 text-xs text-[#D9534F]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{formError}</span>
          </div>
        )}

        <FieldWrapper label="Email" htmlFor="login-email" required>
          <TextInput
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@nurdia.co"
            disabled={submitting}
          />
        </FieldWrapper>

        <FieldWrapper label="Kata Sandi" htmlFor="login-password" required>
          <TextInput
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan kata sandi"
            disabled={submitting}
          />
        </FieldWrapper>

        <Button
          type="submit"
          size="lg"
          loading={submitting}
          className="w-full"
        >
          <LogIn className="h-4 w-4" />
          {submitting ? "Memproses..." : "Masuk"}
        </Button>
      </form>

      {/* Internal Access Notice */}
      <div className="flex items-start gap-2.5 rounded-lg border border-[#DDE2E8] bg-white px-4 py-3 text-xs text-[#6B7785]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#4B8B70] mt-0.5" />
        <p className="leading-relaxed">
          <strong className="font-medium text-[#293442]">
            Akses Internal Keluarga:
          </strong>{" "}
          Pendaftaran mandiri dinonaktifkan. Peran (<code className="text-[11px]">owner</code> /{" "}
          <code className="text-[11px]">operational</code>) dan lokasi tugas
          ditentukan oleh server melalui Supabase Auth &amp;{" "}
          <span className="inline-flex items-center gap-0.5 font-medium text-[#293442]">
            <Lock className="h-3 w-3" /> RLS
          </span>
          .
        </p>
      </div>

      <div className="text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7785] hover:text-[#24364B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Halaman Portofolio
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F3F5F7] px-4 py-10">
      <Suspense
        fallback={
          <div className="w-full max-w-md">
            <LoadingState label="Memuat halaman masuk..." />
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </div>
  );
}
