"use client";

import { AlertTriangle, Clock3, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { AppointmentConflict } from "@/src/features/appointments/types";

type Props = {
  conflicts: AppointmentConflict[];
  saving: boolean;
  onClose: () => void;
  onConfirm: () => void;
  backLabel?: string;
};

export function AppointmentConflictModal({ conflicts, saving, onClose, onConfirm, backLabel = "Voltar e ajustar" }: Props) {
  return (
    <Modal
      open={conflicts.length > 0}
      onClose={onClose}
      title="Confirmar horário ocupado"
      subtitle="Conflito de agenda"
      maxWidth="lg"
    >
      <div className="space-y-4">
        <div className="flex gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-amber-100">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div>
            <p className="text-sm font-semibold">Este profissional já possui atendimento no período.</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/70">
              Você ainda pode manter os dois agendamentos no mesmo horário. Confira o atendimento existente antes de confirmar.
            </p>
          </div>
        </div>

        <ul className="no-scrollbar max-h-72 space-y-3 overflow-y-auto pr-1">
          {conflicts.map((conflict) => {
            const start = new Date(conflict.start_datetime);
            const finish = new Date(conflict.finish_datetime);
            const intervalLabel = `${start.toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
            })}–${finish.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
            const servicesLabel = conflict.services.map((service) => service.name).join(", ");
            return (
              <li key={conflict.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-white">{conflict.client_name ?? "Cliente não informado"}</p>
                    <p className="mt-1 text-sm text-white/60">{servicesLabel || "Serviço não informado"}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-xs font-semibold text-amber-200">
                    <Clock3 className="h-3.5 w-3.5" />
                    {intervalLabel}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-2xl border border-white/10 px-4 py-3 text-sm font-semibold text-white/80 transition hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {backLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={saving}
            className="rounded-2xl bg-amber-300 px-4 py-3 text-sm font-semibold text-black transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <span className="inline-flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Confirmando...
              </span>
            ) : (
              "Confirmar mesmo assim"
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}
