import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Database,
  Eye,
  Layers,
  Lock,
  MapPin,
  Package,
  PackageCheck,
  ShieldCheck,
} from "lucide-react";
import { PublicNavbar } from "@/components/public/PublicNavbar";

const PROBLEMS = [
  {
    title: "Fragmented Product & Stock Records",
    description:
      "Product variants, SKUs, and stock counts become difficult to track accurately when managed across separate notes or spreadsheets.",
  },
  {
    title: "Multi-Channel Order Recording",
    description:
      "Orders arriving from WhatsApp, Instagram, Facebook, and direct purchases require consistent, centralized recording.",
  },
  {
    title: "Pickup Coordination Friction",
    description:
      "Handing over orders to customers without structured pickup verification can lead to miscommunication and misplaced items.",
  },
  {
    title: "Multi-Location Stock Visibility",
    description:
      "Operating across Bandung Kota and Majalaya requires clear visibility into physical, reserved, and available stock at each location.",
  },
];

const FEATURES = [
  {
    icon: Package,
    title: "Product Management",
    description:
      "Organize products, categories, SKUs, variants, and pricing in a structured catalog.",
  },
  {
    icon: Boxes,
    title: "Inventory Management",
    description:
      "Monitor physical, reserved, and available stock separately across Bandung Kota and Majalaya.",
  },
  {
    icon: ClipboardList,
    title: "Order Management",
    description:
      "Record customer orders from multiple channels and track their lifecycle from draft to completion.",
  },
  {
    icon: PackageCheck,
    title: "Pickup Management",
    description:
      "Help operational users verify order readiness and confirm customer pickups reliably.",
  },
  {
    icon: ArrowLeftRight,
    title: "Stock Transfers",
    description:
      "Track stock movement between Bandung Kota and Majalaya from dispatch to receipt.",
  },
  {
    icon: BarChart3,
    title: "Reports & Activity History",
    description:
      "Review business summaries, stock movement logs, and operational audit records.",
  },
];

const TECHNOLOGIES = [
  {
    name: "Next.js",
    role: "App Router & Server/Client Architecture",
    detail: "Structured routing with route-group isolation between public, demo, and internal views.",
  },
  {
    name: "TypeScript",
    role: "End-to-End Type Safety",
    detail: "Strict typing across domain models, validation schemas, and UI components.",
  },
  {
    name: "Tailwind CSS",
    role: "Minimal UI System",
    detail: "Consistent Navy & Muted Green design tokens across desktop, tablet, and mobile.",
  },
  {
    name: "Supabase",
    role: "Authentication & SSR Session Handling",
    detail: "Role-based access control separating Owner and Operational accounts.",
  },
  {
    name: "PostgreSQL",
    role: "Relational Integrity & Atomic RPCs",
    detail: "Row Level Security (RLS), immutable movement logs, and transactional stock updates.",
  },
];

const PREVIEW_MODULES = [
  { label: "Dashboard", active: true },
  { label: "Produk", active: false },
  { label: "Persediaan", active: false },
  { label: "Pesanan", active: false },
  { label: "Pengambilan", active: false },
  { label: "Transfer Stok", active: false },
  { label: "Riwayat Stok", active: false },
];

export default function ProjectIntroductionPage() {
  return (
    <div className="min-h-screen bg-[#F3F5F7] text-[#293442] flex flex-col">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-[#DDE2E8] bg-white">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-md border border-[#DDE2E8] bg-[#F8F9FA] px-3 py-1 text-xs font-medium text-[#24364B]">
                  <Layers className="h-3.5 w-3.5 text-[#4B8B70]" />
                  Portfolio Project — Internal Operations System
                </div>

                <div className="space-y-2">
                  <h1 className="text-3xl font-bold tracking-tight text-[#24364B] sm:text-4xl lg:text-5xl">
                    Nurdia.co
                  </h1>
                  <p className="text-lg font-medium text-[#4B8B70] sm:text-xl">
                    Reseller Management System
                  </p>
                </div>

                <p className="max-w-xl text-base leading-relaxed text-[#6B7785]">
                  A centralized system designed to simplify product management,
                  inventory tracking, order processing, and daily reseller
                  operations.
                </p>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Link
                    href="/demo"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#4B8B70] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3D765E]"
                  >
                    <Eye className="h-4 w-4" />
                    Explore Demo
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="#overview"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#DDE2E8] bg-white px-5 text-sm font-medium text-[#293442] transition-colors hover:bg-[#F8F9FA]"
                  >
                    About This Project
                  </a>
                </div>
              </div>

              {/* Representative Application UI Preview */}
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-xl border border-[#DDE2E8] bg-[#F3F5F7]">
                  {/* Window Header */}
                  <div className="flex items-center justify-between border-b border-[#DDE2E8] bg-white px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DDE2E8]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DDE2E8]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DDE2E8]" />
                      <span className="ml-2 text-xs font-medium text-[#6B7785]">
                        nurdia.co — Workspace Preview
                      </span>
                    </div>
                    <span className="rounded bg-[#F8F9FA] px-2 py-0.5 text-[11px] font-medium text-[#4B8B70] border border-[#E9EDF1]">
                      Bandung Kota &amp; Majalaya
                    </span>
                  </div>

                  {/* Mini Shell */}
                  <div className="grid grid-cols-1 sm:grid-cols-12">
                    {/* Sidebar */}
                    <div className="border-b border-[#34495E] bg-[#24364B] p-3 text-white sm:col-span-4 sm:border-b-0 sm:border-r">
                      <div className="mb-3 flex items-center gap-2 px-2 py-1">
                        <div className="flex h-6 w-6 items-center justify-center rounded bg-[#4B8B70] text-xs font-bold">
                          N
                        </div>
                        <span className="text-xs font-semibold">nurdia.co</span>
                      </div>
                      <ul className="grid grid-cols-2 gap-1 sm:grid-cols-1">
                        {PREVIEW_MODULES.map((m) => (
                          <li
                            key={m.label}
                            className={`rounded px-2.5 py-1.5 text-xs ${
                              m.active
                                ? "bg-[#4B8B70] font-medium text-white"
                                : "text-white/75"
                            }`}
                          >
                            {m.label}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Content Preview */}
                    <div className="space-y-3 p-4 sm:col-span-8">
                      <div className="rounded-lg border border-[#DDE2E8] bg-white p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7785]">
                          Multi-Location Stock Model
                        </p>
                        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                          <div className="rounded border border-[#E9EDF1] bg-[#F8F9FA] p-2">
                            <p className="text-[11px] text-[#6B7785]">Stok Fisik</p>
                            <p className="mt-0.5 text-xs font-semibold text-[#293442]">
                              Physical
                            </p>
                          </div>
                          <div className="rounded border border-[#E9EDF1] bg-[#F8F9FA] p-2">
                            <p className="text-[11px] text-[#6B7785]">Direservasi</p>
                            <p className="mt-0.5 text-xs font-semibold text-[#D99A27]">
                              Reserved
                            </p>
                          </div>
                          <div className="rounded border border-[#E9EDF1] bg-[#F8F9FA] p-2">
                            <p className="text-[11px] text-[#6B7785]">Tersedia</p>
                            <p className="mt-0.5 text-xs font-semibold text-[#27845D]">
                              Available
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-lg border border-[#DDE2E8] bg-white p-3 space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7785]">
                          Order &amp; Pickup Lifecycle
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded border border-[#DDE2E8] bg-[#F8F9FA] px-2 py-0.5 text-[#6B7785]">
                            Draft
                          </span>
                          <span className="text-[#929CA7]">→</span>
                          <span className="rounded border border-[#DDE2E8] bg-[#F8F9FA] px-2 py-0.5 text-[#4384B5]">
                            Confirmed
                          </span>
                          <span className="text-[#929CA7]">→</span>
                          <span className="rounded border border-[#DDE2E8] bg-[#F8F9FA] px-2 py-0.5 text-[#D99A27]">
                            Siap Diambil
                          </span>
                          <span className="text-[#929CA7]">→</span>
                          <span className="rounded border border-[#4B8B70]/30 bg-[#4B8B70]/10 px-2 py-0.5 font-medium text-[#27845D]">
                            Selesai
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-lg border border-[#DDE2E8] bg-white px-3 py-2 text-xs">
                        <span className="flex items-center gap-1.5 text-[#6B7785]">
                          <MapPin className="h-3.5 w-3.5 text-[#4B8B70]" />
                          Bandung Kota ↔ Majalaya
                        </span>
                        <span className="font-medium text-[#24364B]">
                          Role-Based Access
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Project Overview */}
        <section id="overview" className="py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4B8B70]">
                Project Overview
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[#24364B] sm:text-3xl">
                Built for Real-World Family Reseller Operations
              </h2>
              <p className="text-sm leading-relaxed text-[#6B7785] sm:text-base">
                Nurdia.co replaces scattered spreadsheets and manual chat
                follow-ups with a single structured workspace for an owner and
                an operational team working across two locations.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {PROBLEMS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-[#DDE2E8] bg-white p-5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4B8B70]" />
                    <h3 className="text-sm font-semibold text-[#293442]">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-sm leading-relaxed text-[#6B7785]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Key Features */}
        <section
          id="features"
          className="border-y border-[#DDE2E8] bg-white py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4B8B70]">
                Key Features
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[#24364B] sm:text-3xl">
                Focused Operational Workflows
              </h2>
              <p className="text-sm leading-relaxed text-[#6B7785] sm:text-base">
                Each module maps directly to daily reseller tasks—from catalog
                maintenance to verified customer handovers.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-lg border border-[#DDE2E8] bg-[#F8F9FA] p-5 space-y-3"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#DDE2E8] bg-white text-[#24364B]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-[#293442]">
                        {feat.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#6B7785]">
                        {feat.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Application Preview */}
        <section className="py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4B8B70]">
                Application Preview
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[#24364B] sm:text-3xl">
                Structured Views for Owner &amp; Operational Roles
              </h2>
              <p className="text-sm leading-relaxed text-[#6B7785] sm:text-base">
                Designed with a minimal Navy &amp; Muted Green interface so
                non-technical family members can verify pickups and stock levels
                easily on desktop or mobile.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Preview Card 1: Catalog & Inventory */}
              <div className="overflow-hidden rounded-lg border border-[#DDE2E8] bg-white">
                <div className="flex items-center justify-between border-b border-[#E9EDF1] bg-[#F8F9FA] px-4 py-3">
                  <span className="text-xs font-semibold text-[#24364B]">
                    Katalog Produk &amp; Persediaan Multi-Lokasi
                  </span>
                  <span className="text-[11px] text-[#6B7785]">
                    /demo/products &amp; /demo/inventory
                  </span>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-3 rounded-md border border-[#E9EDF1] p-3">
                    <Image
                      src="/products/serum.svg"
                      alt="Product illustration preview"
                      width={48}
                      height={48}
                      loading="eager"
                      className="h-12 w-12 shrink-0 rounded-md border border-[#E9EDF1] bg-[#F8F9FA] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#293442]">
                        Skincare, Cosmetics, Perfume &amp; Fashion
                      </p>
                      <p className="text-xs text-[#6B7785]">
                        SKU-tracked variants with separate Bandung Kota &amp;
                        Majalaya stock balances
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-md border border-[#E9EDF1] bg-[#F8F9FA] p-3">
                      <p className="font-medium text-[#24364B]">Owner View</p>
                      <p className="mt-1 text-[#6B7785]">
                        Full access to catalog, pricing, transfers, reports, and
                        both locations.
                      </p>
                    </div>
                    <div className="rounded-md border border-[#E9EDF1] bg-[#F8F9FA] p-3">
                      <p className="font-medium text-[#24364B]">
                        Operational View
                      </p>
                      <p className="mt-1 text-[#6B7785]">
                        Focused on assigned location stock, orders, and pickup
                        confirmations without purchase cost exposure.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Preview Card 2: Orders, Pickups & Transfers */}
              <div className="overflow-hidden rounded-lg border border-[#DDE2E8] bg-white">
                <div className="flex items-center justify-between border-b border-[#E9EDF1] bg-[#F8F9FA] px-4 py-3">
                  <span className="text-xs font-semibold text-[#24364B]">
                    Pesanan, Pengambilan Barang &amp; Transfer Stok
                  </span>
                  <span className="text-[11px] text-[#6B7785]">
                    /demo/orders &amp; /demo/pickups
                  </span>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-3 rounded-md border border-[#E9EDF1] p-3">
                    <Image
                      src="/products/perfume.svg"
                      alt="Order and pickup illustration preview"
                      width={48}
                      height={48}
                      loading="eager"
                      className="h-12 w-12 shrink-0 rounded-md border border-[#E9EDF1] bg-[#F8F9FA] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#293442]">
                        Atomic Reservation &amp; Handover Tracking
                      </p>
                      <p className="text-xs text-[#6B7785]">
                        Confirmed orders reserve stock; completed pickups deduct
                        physical stock and record immutable movements
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E9EDF1] bg-[#F8F9FA] px-3 py-2.5 text-xs">
                    <span className="text-[#6B7785]">
                      Supported Order Sources:
                    </span>
                    <div className="flex flex-wrap gap-1.5 font-medium text-[#24364B]">
                      <span className="rounded border border-[#DDE2E8] bg-white px-2 py-0.5">
                        WhatsApp
                      </span>
                      <span className="rounded border border-[#DDE2E8] bg-white px-2 py-0.5">
                        Instagram
                      </span>
                      <span className="rounded border border-[#DDE2E8] bg-white px-2 py-0.5">
                        Facebook
                      </span>
                      <span className="rounded border border-[#DDE2E8] bg-white px-2 py-0.5">
                        Direct
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* About the Project & Technology Overview */}
        <section
          id="about"
          className="border-y border-[#DDE2E8] bg-white py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4B8B70]">
                About the Project &amp; Technology Overview
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[#24364B] sm:text-3xl">
                Architecture &amp; Technology Stack
              </h2>
              <p className="text-sm leading-relaxed text-[#6B7785] sm:text-base">
                Built as a modular web application with strict separation
                between public portfolio pages, read-only demo mode, and
                authenticated internal operations.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TECHNOLOGIES.map((tech) => (
                <div
                  key={tech.name}
                  className="rounded-lg border border-[#DDE2E8] bg-[#F8F9FA] p-5 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#24364B]">
                      {tech.name}
                    </h3>
                    <Database className="h-3.5 w-3.5 text-[#4B8B70]" />
                  </div>
                  <p className="text-xs font-medium text-[#4B8B70]">
                    {tech.role}
                  </p>
                  <p className="text-xs leading-relaxed text-[#6B7785]">
                    {tech.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Demo Call to Action */}
        <section className="py-14 sm:py-16">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="rounded-xl border border-[#DDE2E8] bg-white p-6 sm:p-10 text-center space-y-5">
              <div className="inline-flex items-center gap-2 rounded-md border border-[#4B8B70]/30 bg-[#4B8B70]/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#27845D]">
                <ShieldCheck className="h-3.5 w-3.5" />
                DEMO MODE — READ ONLY
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-semibold tracking-tight text-[#24364B] sm:text-3xl">
                  Explore Nurdia.co
                </h2>
                <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#6B7785] sm:text-base">
                  Experience how a reseller management system organizes
                  products, inventory, orders, and daily operations.
                </p>
              </div>

              <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  href="/demo"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#4B8B70] px-6 text-sm font-medium text-white transition-colors hover:bg-[#3D765E]"
                >
                  <Eye className="h-4 w-4" />
                  Try Interactive Demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#DDE2E8] bg-white px-5 text-sm font-medium text-[#293442] transition-colors hover:bg-[#F8F9FA]"
                >
                  <Lock className="h-4 w-4 text-[#6B7785]" />
                  Internal Login
                </Link>
              </div>

              <p className="text-xs text-[#929CA7]">
                Demo data is simulated for demonstration purposes only and
                cannot access or modify live operational records.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DDE2E8] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#24364B]">
                Nurdia.co
              </span>
              <span className="text-xs text-[#6B7785]">—</span>
              <span className="text-xs text-[#6B7785]">
                Reseller Management System
              </span>
            </div>
            <p className="text-xs text-[#929CA7]">Portfolio Project</p>
          </div>

          <div className="flex items-center gap-5 text-xs font-medium">
            <Link
              href="/demo"
              className="text-[#4B8B70] transition-colors hover:text-[#3D765E]"
            >
              Demo Mode
            </Link>
            <Link
              href="/login"
              className="text-[#6B7785] transition-colors hover:text-[#24364B]"
            >
              Internal Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
