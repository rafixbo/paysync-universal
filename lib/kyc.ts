// KYC gate — shared by all /api/v1/* routes.
// Until KYC is APPROVED, a user's API key is INACTIVE:
// verify, transactions ingest, synctransaction, list and verify-payment
// all return 403 { error: "KYC_NOT_APPROVED" }.
// Admin (first user) is auto-APPROVED and exempt.
import type { User } from "./store";

export function kycApproved(u: User | null): boolean {
  if (!u) return false;
  if (u.isAdmin) return true;
  return u.kycStatus === "APPROVED";
}

export function kycForbiddenResponse() {
  return new Response(
    JSON.stringify({
      error: "KYC_NOT_APPROVED",
      message: "Your KYC is not approved yet. Submit KYC from your dashboard and wait for admin approval before using the API.",
    }),
    { status: 403, headers: { "Content-Type": "application/json" } }
  );
}
