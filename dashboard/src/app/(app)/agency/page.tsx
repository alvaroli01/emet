import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Megaphone, ChevronLeft, ChevronRight } from "lucide-react";
import { getSession } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { loadMembers } from "@/lib/boards";
import { madridDay } from "@/lib/office";
import { shortDate } from "@/lib/format";
import { PageHero } from "@/components/shell/page-hero";
import { DataTable, type Field, type Row } from "@/components/data-table";
import { ApproveLink } from "@/components/agency/approve-link";

type Client = Row & { name: string; status: string; monthly_fee: number | string | null; approve_token: string };
type Piece = Row & { client_id: string; planned_for: string; status: string; idea: string; platform: string; client_note?: string | null };

const DONE = ["scheduled", "live"];
const monthAdd = (m: string, n: number) => {
  const d = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

/** emet Agency: the clients we run marketing for and each client's monthly content calendar. Playbook in the vault. */
export default async function AgencyPage({ searchParams }: { searchParams: Promise<{ c?: string; m?: string }> }) {
  const { c, m } = await searchParams;
  const { me } = await getSession();
  const supabase = await createClient();
  const t = await getTranslations("agency");
  const tn = await getTranslations("nav");
  const locale = await getLocale();
  const today = madridDay(Date.now());
  const month = m && /^\d{4}-\d{2}$/.test(m) ? m : today.slice(0, 7);
  const canEdit = !me.is_guest && !me.is_coach;

  await supabase.rpc("agency_auto_approve"); // the 48 h rule, applied whenever the team looks
  const in7 = new Date(Date.parse(today + "T12:00:00Z") + 7 * 864e5).toISOString().slice(0, 10);
  const [members, clientsRes, openRes, waitingRes] = await Promise.all([
    loadMembers(),
    supabase.from("agency_clients").select("*").order("status").order("name").returns<Client[]>(),
    // Everything not yet scheduled up to a week ahead, all clients: the Monday check
    supabase.from("agency_pieces").select("id, client_id, planned_for, status, idea, platform, client_note").not("status", "in", `(${DONE.join(",")})`)
      .lte("planned_for", in7).order("planned_for").returns<Piece[]>(),
    supabase.from("agency_pieces").select("id", { count: "exact", head: true }).eq("status", "to_client"),
  ]);
  const clients = clientsRes.data ?? [];
  const live = clients.filter((x) => x.status !== "ended");
  const client = clients.find((x) => x.id === c) ?? live[0] ?? null;
  const pieces = client
    ? ((await supabase.from("agency_pieces").select("*").eq("client_id", client.id)
        .gte("planned_for", month + "-01").lt("planned_for", monthAdd(month, 1) + "-01").order("planned_for").returns<Piece[]>()).data ?? [])
    : [];
  const open = openRes.data ?? [];
  const nameOf = (id: string) => clients.find((x) => x.id === id)?.name ?? "";

  const opt = (keys: readonly string[], group: string) => keys.map((k) => ({ value: k, label: t(`${group}.${k}`) }));
  const clientFields: Field[] = [
    { key: "name", label: t("f.name"), type: "text", required: true },
    { key: "package", label: t("f.package"), type: "select", required: true, options: opt(["starter", "growth", "expansion", "custom"] as const, "package") },
    { key: "monthly_fee", label: t("f.fee"), type: "money" },
    { key: "status", label: t("f.status"), type: "select", required: true, options: opt(["onboarding", "active", "paused", "ended"] as const, "clientStatus") },
    { key: "main_contact_id", label: t("f.mainContact"), type: "person" },
    { key: "renewal_date", label: t("f.renewal"), type: "date" },
    { key: "start_date", label: t("f.start"), type: "date", list: false },
    { key: "languages", label: t("f.languages"), type: "text", list: false, placeholder: "ES, EN" },
    { key: "platforms", label: t("f.platforms"), type: "text", list: false, placeholder: "Instagram, TikTok" },
    { key: "drive_url", label: t("f.drive"), type: "text", list: false, placeholder: "https://drive.google.com/…" },
    { key: "notes", label: t("f.notes"), type: "textarea", list: false },
  ];
  const pieceFields: Field[] = [
    { key: "planned_for", label: t("f.date"), type: "date", required: true },
    { key: "platform", label: t("f.platform"), type: "text", required: true, placeholder: "instagram" },
    { key: "format", label: t("f.format"), type: "select", required: true, options: opt(["post", "carousel", "reel", "story", "ad", "other"] as const, "format") },
    { key: "idea", label: t("f.idea"), type: "textarea", required: true },
    { key: "goal", label: t("f.goal"), type: "select", options: opt(["reach", "trust", "sell"] as const, "goal") },
    { key: "language", label: t("f.language"), type: "text", placeholder: "ES" },
    { key: "owner_id", label: t("f.owner"), type: "person" },
    { key: "status", label: t("f.status"), type: "select", required: true, options: opt(["idea", "making", "check", "to_client", "approved", "scheduled", "live"] as const, "pieceStatus") },
    { key: "file_link", label: t("f.file"), type: "text", list: false, placeholder: "https://…" },
    { key: "client_note", label: t("f.clientNote"), type: "textarea", list: false },
  ];

  const mrr = clients.filter((x) => x.status === "active").reduce((s, x) => s + Number(x.monthly_fee ?? 0), 0);
  const waiting = waitingRes.count ?? 0;
  const late = open.filter((p) => p.planned_for < today).length;
  const lines = [
    ...(late ? [{ text: t("lineLate", { n: late }), tone: "bad" as const }] : []),
    ...open.filter((p) => p.client_note && p.status === "making").length ? [{ text: t("lineChanges"), tone: "warn" as const }] : [],
  ];

  return (
    <div className="space-y-6">
      <PageHero section={{ label: tn("agency"), icon: <Megaphone size={16} /> }} title={t("title")} subtitle={t("subtitle")} lines={lines}
        stats={[
          { label: t("statClients"), value: clients.filter((x) => x.status === "active").length, kind: "num" },
          { label: t("statMrr"), value: mrr, kind: "eur", hint: t("statMrrHint") },
          { label: t("statWaiting"), value: waiting, kind: "num" },
          { label: t("statLate"), value: late, kind: "num" },
        ]} />

      {/* The Monday check: what's due this week, all clients */}
      <section className="panel p-5">
        <h2 className="font-semibold">{t("weekTitle")}</h2>
        <p className="mb-3 text-xs text-muted">{t("weekHint")}</p>
        {open.length ? (
          <ul className="divide-y divide-line">
            {open.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className={`w-20 shrink-0 tabular-nums ${p.planned_for < today ? "font-semibold text-bad" : "text-muted"}`}>{shortDate(p.planned_for, locale)}</span>
                <Link href={`/agency?c=${p.client_id}&m=${p.planned_for.slice(0, 7)}`} className="font-medium hover:underline">{nameOf(p.client_id)}</Link>
                <span className="min-w-0 flex-1 truncate">{p.idea}</span>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs">{t(`pieceStatus.${p.status}`)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted">{t("weekEmpty")}</p>}
      </section>

      <DataTable table="agency_clients" title={t("clientsTitle")} rows={clients} fields={clientFields} members={members} canEdit={canEdit}
        defaults={{ main_contact_id: me.id, status: "onboarding", package: "starter" }} emptyText={t("clientsEmpty")} addLabel={t("addClient")} />

      {client && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {live.map((x) => (
              <Link key={x.id} href={`/agency?c=${x.id}&m=${month}`} aria-current={x.id === client.id ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 text-sm ${x.id === client.id ? "bg-brand text-white" : "bg-surface-2 hover:brightness-110"}`}>{x.name}</Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              <Link href={`/agency?c=${client.id}&m=${monthAdd(month, -1)}`} aria-label={t("prevMonth")} className="grid size-8 place-items-center rounded-lg hover:bg-surface-2"><ChevronLeft size={16} /></Link>
              <span className="min-w-32 text-center font-semibold first-letter:uppercase">
                {new Date(month + "-15T12:00:00Z").toLocaleDateString(locale, { month: "long", year: "numeric" })}
              </span>
              <Link href={`/agency?c=${client.id}&m=${monthAdd(month, 1)}`} aria-label={t("nextMonth")} className="grid size-8 place-items-center rounded-lg hover:bg-surface-2"><ChevronRight size={16} /></Link>
            </div>
            <span className="text-sm text-muted">{t("progress", { live: pieces.filter((p) => DONE.includes(p.status)).length, total: pieces.length })}</span>
            <div className="ml-auto"><ApproveLink token={client.approve_token} /></div>
          </div>
          <DataTable key={client.id + month} table="agency_pieces" title={t("calendarTitle", { client: client.name })} rows={pieces} fields={pieceFields}
            members={members} canEdit={canEdit} defaults={{ client_id: client.id, owner_id: me.id, status: "idea", format: "post", platform: "instagram" }}
            emptyText={t("calendarEmpty")} addLabel={t("addPiece")} />
          <p className="text-xs text-muted">{t("flowHint")}</p>
        </section>
      )}
    </div>
  );
}
