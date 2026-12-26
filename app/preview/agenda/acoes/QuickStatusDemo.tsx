"use client";

import { useCallback, useRef, useState } from "react";
import { AppointmentDetailScreen } from "@/src/features/appointments/components/AppointmentDetailScreen";
import { useAppointmentDetail } from "@/src/features/appointments/hooks/useAppointmentDetail";
import type { TokenRefreshService } from "@/src/features/shared/utils/auth";

const fixture = {
  id: 77,
  status: "agendado",
  date_time: "2026-09-15T10:00:00",
  start_datetime: "2026-09-15T10:00:00",
  finish_datetime: "2026-09-15T10:30:00",
  client_name: "Cliente fictício",
  professional_name: "Profissional teste",
  services: [{ id: 1, name: "Corte", category_name: "Cabelo" }],
  payment_type: "pix",
  price_paid: "50.00",
};

export function QuickStatusDemo() {
  const [occupied, setOccupied] = useState(true);
  const item = useRef(fixture);
  const simulate = useCallback<TokenRefreshService["fetchWithAuth"]>(async (_, init) => {
    if (init?.method === "PATCH") {
      const { status, confirm_overbooking } = JSON.parse(String(init.body));
      if (occupied && ["agendado", "realizado"].includes(status) && !confirm_overbooking) {
        return Response.json({
          code: "appointment_conflict",
          detail: "Horário ocupado",
          conflicts: [{ ...fixture, id: 78, client_name: "Outro cliente fictício" }],
        }, { status: 409 });
      }
      item.current = { ...item.current, status };
    }
    return Response.json(item.current);
  }, [occupied]);
  const detail = useAppointmentDetail({ appointmentId: 77, accessToken: "demo", fetchWithAuth: simulate });

  return (
    <main className="mx-auto max-w-xl space-y-5 px-5 py-8 text-white">
      <p>Simulação local · Dados fictícios, sem gravação</p>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={occupied} onChange={(event) => setOccupied(event.target.checked)} />
        Simular horário ocupado
      </label>
      <AppointmentDetailScreen appointmentId={77} detailState={detail} onBack={() => window.history.back()} />
    </main>
  );
}
