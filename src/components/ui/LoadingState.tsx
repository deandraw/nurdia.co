import React from "react";

export function LoadingState({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-[#DDE2E8] bg-white px-6 py-12">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#4B8B70] border-t-transparent" />
      <p className="mt-3 text-xs text-[#6B7785]">{label}</p>
    </div>
  );
}
