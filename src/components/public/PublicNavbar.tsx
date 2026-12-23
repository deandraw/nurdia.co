"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Eye, Lock, Menu, X } from "lucide-react";

const NAV_LINKS = [
  { label: "Overview", href: "#overview" },
  { label: "Features", href: "#features" },
  { label: "About the Project", href: "#about" },
];

export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[#DDE2E8] bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#24364B] text-sm font-bold text-white">
            N
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-base font-semibold tracking-tight text-[#24364B]">
              Nurdia.co
            </span>
            <span className="hidden text-xs text-[#6B7785] sm:inline">
              Reseller Management System
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#6B7785] transition-colors hover:text-[#24364B]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="inline-flex h-9 items-center gap-1.5 px-2.5 text-xs font-medium text-[#6B7785] transition-colors hover:text-[#24364B]"
          >
            <Lock className="h-3.5 w-3.5" />
            Internal Login
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#4B8B70] px-4 text-sm font-medium text-white transition-colors hover:bg-[#3D765E]"
          >
            <Eye className="h-4 w-4" />
            Explore Demo
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#DDE2E8] bg-white text-[#24364B] transition-colors hover:bg-[#F8F9FA] md:hidden"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E9EDF1] bg-white px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-2 py-1.5 text-sm font-medium text-[#293442] hover:bg-[#F8F9FA]"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-[#E9EDF1] pt-3">
              <Link
                href="/demo"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-[#4B8B70] px-4 text-sm font-medium text-white transition-colors hover:bg-[#3D765E]"
              >
                <Eye className="h-4 w-4" />
                Explore Demo
              </Link>
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-[#DDE2E8] bg-white px-4 text-sm font-medium text-[#293442] transition-colors hover:bg-[#F8F9FA]"
              >
                <Lock className="h-4 w-4 text-[#6B7785]" />
                Internal Login
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
