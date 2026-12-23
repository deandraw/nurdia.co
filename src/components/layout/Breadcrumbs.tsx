"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
      <Link
        href="/dashboard"
        className="text-[#6B7785] hover:text-[#24364B] transition-colors"
      >
        nurdia.co
      </Link>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={item.label}>
            <ChevronRight className="h-3.5 w-3.5 text-[#929CA7]" />
            {item.href && !isLast ? (
              <Link
                href={item.href}
                className="text-[#6B7785] hover:text-[#24364B] transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span className="font-medium text-[#293442]">{item.label}</span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
