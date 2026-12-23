import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountId, AccountProfile, LocationId } from "@/lib/types";

export type DbUserRole = "owner" | "operational";

export interface DbProfile {
  id: string;
  full_name: string;
  role: DbUserRole;
  primary_location_id: string | null;
}

export interface ResolvedAuthProfile {
  profile: DbProfile;
  accountId: AccountId;
  accountProfile: AccountProfile;
}

function mapLocationNameToId(name: string | null | undefined): LocationId | undefined {
  if (!name) return undefined;
  const normalized = name.trim().toLowerCase();
  if (normalized === "bandung kota") return "bandung_kota";
  if (normalized === "majalaya") return "majalaya";
  return undefined;
}

/**
 * Fetches the authenticated user's profile from public.profiles.
 * Never assigns default Owner privileges; returns null if missing or invalid.
 */
export async function fetchResolvedProfile(
  supabase: SupabaseClient,
  userId: string
): Promise<{ data: ResolvedAuthProfile | null; error: string | null }> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, role, primary_location_id")
    .eq("id", userId)
    .maybeSingle<DbProfile>();

  if (profileError) {
    return {
      data: null,
      error: "Gagal memuat profil pengguna dari server.",
    };
  }

  if (!profile) {
    return {
      data: null,
      error:
        "Profil pengguna tidak ditemukan di sistem. Hubungi Owner untuk aktivasi akun.",
    };
  }

  if (profile.role !== "owner" && profile.role !== "operational") {
    return {
      data: null,
      error: "Peran akun tidak valid.",
    };
  }

  let operationalLocation: LocationId | undefined;

  if (profile.role === "operational") {
    if (!profile.primary_location_id) {
      return {
        data: null,
        error:
          "Akun operasional belum memiliki lokasi tugas. Hubungi Owner.",
      };
    }

    const { data: loc, error: locError } = await supabase
      .from("locations")
      .select("name")
      .eq("id", profile.primary_location_id)
      .maybeSingle<{ name: string }>();

    if (locError || !loc) {
      return {
        data: null,
        error: "Lokasi operasional akun tidak ditemukan.",
      };
    }

    operationalLocation = mapLocationNameToId(loc.name);
    if (!operationalLocation) {
      return {
        data: null,
        error: "Lokasi operasional akun tidak dikenali.",
      };
    }
  }

  const accountId: AccountId =
    profile.role === "owner" ? "nabila" : "dindin_fam";

  const accountProfile: AccountProfile = {
    id: accountId,
    name: profile.full_name,
    roleLabel: profile.role === "owner" ? "Owner" : "Akses Operasional",
    description:
      profile.role === "owner"
        ? "Akses penuh."
        : "Akses terbatas untuk membantu operasional keluarga.",
    operationalLocation,
  };

  return {
    data: {
      profile,
      accountId,
      accountProfile,
    },
    error: null,
  };
}
