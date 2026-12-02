import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { ClientReview, type ReviewPiece } from "@/components/agency/client-review";

export const metadata: Metadata = { title: "emet · Review", robots: { index: false, follow: false } };

/** Public page (no login) where an agency client approves the content we sent them. The token is the key. */
export default async function ClientReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations("agencyReview");
  const valid = /^[0-9a-f-]{36}$/i.test(token);
  const data = valid ? (await (await createClient()).rpc("agency_review", { p_token: token })).data as { client: string; pieces: ReviewPiece[] } | null : null;
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <p className="text-sm font-semibold tracking-wide text-brand">emet</p>
      {data ? (
        <>
          <h1 className="mt-1 text-2xl font-bold">{t("title", { client: data.client })}</h1>
          <p className="mt-2 text-sm text-muted">{t("subtitle")}</p>
          <ClientReview token={token} pieces={data.pieces} />
        </>
      ) : (
        <h1 className="mt-1 text-xl font-semibold">{t("notFound")}</h1>
      )}
    </main>
  );
}
