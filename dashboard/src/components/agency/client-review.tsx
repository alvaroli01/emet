"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, ExternalLink, PencilLine } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast";
import { shortDate } from "@/lib/format";

export type ReviewPiece = {
  id: string; planned_for: string; platform: string; format: string; idea: string; language: string | null;
  file_link: string | null; status: string; sent_at: string | null; client_note: string | null;
};

/** The client's list: approve each piece with one tap, or say what to change. */
export function ClientReview({ token, pieces }: { token: string; pieces: ReviewPiece[] }) {
  const t = useTranslations("agencyReview");
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const supabase = useMemo(() => createClient(), []);
  const [changing, setChanging] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const todo = pieces.filter((p) => p.status === "to_client");
  const done = pieces.filter((p) => p.status !== "to_client");

  async function decide(id: string, ok: boolean) {
    setBusy(true);
    const { data, error } = await supabase.rpc("agency_decide", { p_token: token, p_piece: id, p_ok: ok, p_note: ok ? null : note });
    setBusy(false);
    if (error || !data) { toast("error", t("error")); return; }
    toast("ok", ok ? t("approved") : t("sentBack"));
    setChanging(null); setNote("");
    router.refresh();
  }

  const head = (p: ReviewPiece) => (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
      <span className="font-semibold text-ink">{shortDate(p.planned_for, locale)}</span>
      <span>{p.platform} · {p.format}{p.language ? ` · ${p.language}` : ""}</span>
    </div>
  );

  return (
    <div className="mt-8 space-y-8">
      <section>
        <h2 className="mb-3 font-semibold">{t("toReview", { n: todo.length })}</h2>
        {todo.length ? (
          <ul className="space-y-3">
            {todo.map((p) => (
              <li key={p.id} className="panel space-y-3 p-4">
                {head(p)}
                <p className="whitespace-pre-wrap">{p.idea}</p>
                {p.file_link && /^https?:\/\//.test(p.file_link) && (
                  <a href={p.file_link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-brand hover:underline">
                    <ExternalLink size={14} />{t("open")}
                  </a>
                )}
                {changing === p.id ? (
                  <div className="space-y-2">
                    <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} autoFocus
                      placeholder={t("changePlaceholder")} className="w-full rounded-lg border border-line bg-surface-2 p-2 text-sm" />
                    <div className="flex gap-2">
                      <button disabled={busy || !note.trim()} onClick={() => decide(p.id, false)} className="rounded-lg bg-warn px-3 py-2 text-sm font-semibold text-black disabled:opacity-50">{t("sendChanges")}</button>
                      <button onClick={() => { setChanging(null); setNote(""); }} className="rounded-lg px-3 py-2 text-sm hover:bg-surface-2">{t("cancel")}</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button disabled={busy} onClick={() => decide(p.id, true)} className="inline-flex items-center gap-1.5 rounded-lg bg-ok px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"><Check size={16} />{t("approve")}</button>
                    <button disabled={busy} onClick={() => setChanging(p.id)} className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-4 py-2 text-sm hover:brightness-110"><PencilLine size={16} />{t("change")}</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">{t("nothing")}</p>}
        <p className="mt-3 text-xs text-muted">{t("auto")}</p>
      </section>
      {done.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">{t("doneTitle")}</h2>
          <ul className="space-y-2">
            {done.map((p) => (
              <li key={p.id} className="panel flex items-start gap-3 p-3 text-sm">
                <Check size={16} className="mt-0.5 shrink-0 text-ok" />
                <div className="min-w-0">{head(p)}<p className="truncate">{p.idea}</p></div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
