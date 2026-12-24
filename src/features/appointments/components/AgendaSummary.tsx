"use client";

import { useState } from "react";
import { ChevronDown, Eye, EyeOff } from "lucide-react";
import { formatCurrency } from "@/src/features/shared/utils/money";
import type { PeriodSummary } from "../utils/periodSummary";

export function AgendaSummary({ summary, loading }: { summary: PeriodSummary | null; loading: boolean }) {
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const money = (value: number | null) => !visible ? "R$ •••••" : value === null ? "—" : formatCurrency((value / 100).toFixed(2));
  const ratio = summary?.forecast ? summary.realized / summary.forecast : 0;
  const percent = Math.round(ratio * 100);

  return (
    <section aria-label="Resumo do período" aria-busy={loading}
      className="rounded-[24px] border border-white/10 bg-[#151515] px-4 pt-3 text-white tabular-nums sm:px-6">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold tracking-tight">Resumo do período</h2>
        <button type="button" aria-label={visible ? "Ocultar valores" : "Mostrar valores"}
          className="-mr-2 grid size-10 place-items-center rounded-full text-white/70 hover:bg-white/10"
          onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {loading ? (
        <div className="my-5 h-32 animate-pulse rounded-xl bg-white/5" />
      ) : !summary ? (
        <p className="pb-4 text-sm text-white/70">Resumo indisponível.</p>
      ) : (
        <>
          <div className="mt-1 flex flex-wrap items-end justify-between gap-2 [overflow-wrap:anywhere]">
            <div>
              <p className="text-[clamp(1.45rem,6.5vw,2rem)] font-semibold leading-tight tracking-tight">{money(summary.realized)}</p>
              <p className="mt-1 text-xs text-white/70">Realizado</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-lg font-semibold leading-tight tracking-tight">{money(summary.forecast)}</p>
              <p className="mt-1 text-xs text-white/70">Previsto</p>
            </div>
          </div>
          {summary.forecast === null ? (
            <p className="mt-3 text-xs text-white/70">Previsão indisponível com resultados parciais.</p>
          ) : (
            <>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-current/20">
                {visible && (
                  <div role="progressbar" aria-label="Percentual realizado" aria-valuenow={percent}
                    className="h-full rounded-full bg-current" style={{ width: `${ratio * 100}%` }} />
                )}
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-1 text-xs text-white/70">
                <span>{visible ? `${percent}% do previsto` : "••• do previsto"}</span>
                <div className="flex gap-1"><span>Total pendente</span><span>{money(summary.unpaid)}</span></div>
              </div>
            </>
          )}
          <dl className="mt-3 flex flex-wrap justify-between gap-2 border-y border-white/10 py-3">
            {Object.entries({ Total: summary.count, Realizados: summary.completed, Pendentes: summary.pending, Cancelados: summary.canceled }).map(([label, count]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="text-[11px] text-white/70 sm:text-xs">{label}</dt>
                <dd className="text-xl font-semibold">{visible ? count ?? "—" : "•••"}</dd>
              </div>
            ))}
          </dl>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            className="flex min-h-11 w-full items-center justify-end gap-2 text-xs font-medium text-white/80">
            {expanded ? "Ocultar detalhes" : "Ver detalhes"}
            <ChevronDown size={15} className={expanded ? "rotate-180" : ""} />
          </button>
          {expanded && (
            <div className="pb-4 text-sm">
              <h3 className="font-medium">Faturado por profissional</h3>
              <p className="mt-1 text-xs text-white/70">Valores realizados e contagem de todos os status.</p>
              {summary.professionals.length ? (
                <ul className="mt-2 divide-y divide-white/10">
                  {summary.professionals.map((row) => (
                    <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2 [overflow-wrap:anywhere]">
                      <span>{row.name}</span>
                      <div className="ml-auto text-right">
                        <span className="block font-semibold">{visible ? formatCurrency(row.total) : "R$ •••••"}</span>
                        <span className="text-xs text-white/70">{visible ? `${row.count} ${row.count === 1 ? "atendimento" : "atendimentos"}` : "•••"}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-white/70">{summary.forecast === null ? "Detalhamento indisponível." : "Nenhum profissional encontrado."}</p>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
