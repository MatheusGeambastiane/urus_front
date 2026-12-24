import type { AppointmentItem, AppointmentsResponse } from "../types";

type SummaryInput = Pick<AppointmentsResponse, "results" | "count" | "next" | "previous" |
  "completed_total_price" | "completed_total_count" | "scheduled_by_professional">;

const cents = (price: string) => Math.round(Number(price) * 100);

function groupProfessionals(items: AppointmentItem[]) {
  const rows = new Map<number, { id: number; name: string; count: number; total: string }>();
  for (const item of items) {
    if (item.professional == null) continue;
    const row = rows.get(item.professional) ?? {
      id: item.professional, name: item.professional_name ?? "Profissional", count: 0, total: "0",
    };
    row.count++;
    if (item.status === "realizado") row.total = ((cents(row.total) + cents(item.price_paid)) / 100).toFixed(2);
    rows.set(row.id, row);
  }
  return Array.from(rows.values());
}

export function periodSummary(data: SummaryInput) {
  return summarize(data, !data.next && !data.previous && data.results.length === data.count);
}

function summarize(data: Omit<SummaryInput, "next" | "previous">, complete: boolean) {
  const { results, count } = data;
  // total_scheduled includes cancellations. scheduled_status_total excludes started visits.
  const pending = complete ? results.filter((item) => item.status === "agendado" || item.status === "iniciado") : null;
  const unpaid = pending?.reduce((sum, item) => sum + cents(item.price_paid), 0) ?? null;
  const realized = cents(data.completed_total_price);
  return {
    count, realized, unpaid,
    forecast: unpaid === null ? null : realized + unpaid,
    completed: data.completed_total_count,
    pending: pending?.length ?? null,
    canceled: complete ? results.filter((item) => item.status === "cancelado").length : null,
    professionals: data.scheduled_by_professional ?? (complete ? groupProfessionals(results) : []),
  };
}

export type PeriodSummary = ReturnType<typeof periodSummary>;

export function afterStatusChange(summary: PeriodSummary, before: AppointmentItem, after: AppointmentItem, items: AppointmentItem[]) {
  // Apply only the confirmed change to the API totals, even on a partial page.
  const wasDone = before.status === "realizado";
  const isDone = after.status === "realizado";
  const delta = (isDone ? cents(after.price_paid) : 0) - (wasDone ? cents(before.price_paid) : 0);
  return summarize({
    results: items, count: summary.count,
    completed_total_price: ((summary.realized + delta) / 100).toFixed(2),
    completed_total_count: summary.completed + Number(isDone) - Number(wasDone),
    scheduled_by_professional: summary.professionals.map((row) => row.id === after.professional
      ? { ...row, total: ((cents(row.total) + delta) / 100).toFixed(2) }
      : row),
  }, summary.pending !== null && items.length === summary.count);
}
