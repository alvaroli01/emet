"use client";

import { useTranslations } from "next-intl";
import { Link2 } from "lucide-react";
import { useToast } from "@/components/toast";

/** Copies the client's private approval page link (no login needed; send it on WhatsApp). */
export function ApproveLink({ token }: { token: string }) {
  const t = useTranslations("agency");
  const toast = useToast();
  async function copy() {
    const url = `${window.location.origin}/a/${token}`;
    try { await navigator.clipboard.writeText(url); toast("ok", t("linkCopied")); }
    catch { window.prompt(t("copyLink"), url); }
  }
  return (
    <button onClick={copy} className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-1.5 text-sm hover:brightness-110">
      <Link2 size={15} />{t("copyLink")}
    </button>
  );
}
