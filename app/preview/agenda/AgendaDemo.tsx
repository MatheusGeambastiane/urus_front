"use client";

import { useState } from "react";
import { AgendaSummary } from "@/src/features/appointments/components/AgendaSummary";
import { periodSummary } from "@/src/features/appointments/utils/periodSummary";
import { AppointmentList } from "@/src/features/appointments/components/AppointmentList";
import type { AppointmentItem } from "@/src/features/appointments/types";

const services = [{ id: 1, name: "Corte", price: "50.00" }];
const fixtures: AppointmentItem[] = ["agendado", "realizado", "cancelado", "iniciado"].map((status, id) => ({
  id,
  status,
  date_time: `2026-09-15T${10 + id}:00:00`,
  client: null,
  client_name: `Cliente fictício ${id + 1}`,
  professional: 1,
  professional_name: "Profissional teste",
  services: [{ ...services[0], category_name: "Cabelo" }],
  price_paid: services[0].price,
  discount: null,
  payment_type: "pix",
  observations: null,
}));

export function AgendaDemo() {
  const [items, setItems] = useState(fixtures);
  const completed = items.filter((item) => item.status === "realizado");
  const summary = periodSummary({
    results: items,
    count: items.length,
    next: null,
    previous: null,
    completed_total_count: completed.length,
    completed_total_price: completed.reduce((sum, item) => sum + Number(item.price_paid), 0).toFixed(2),
  });
  const [message, setMessage] = useState("");
  function change(id: number, status: string, payment?: string) {
    setItems((list) => list.map((item) => item.id === id
      ? { ...item, status, payment_type: payment ?? item.payment_type }
      : item));
    setMessage(`Cliente fictício ${id + 1} · ${status}`);
  }

  return (
    <main className="mx-auto max-w-xl space-y-5 px-5 py-8 text-white">
      <h1 className="text-2xl font-semibold">Agenda de demonstração</h1>
      <p className="text-sm text-neutral-400">
        Dados fictícios, sem gravação. Arraste para a direita para concluir ou para a esquerda
        para cancelar ou reabrir. Confirme no cartão.
      </p>
      <AgendaSummary summary={summary} loading={false} />
      <button className="rounded-full border px-4 py-2" onClick={() => { setItems([...fixtures]); setMessage(""); }}>
        Reiniciar simulação
      </button>
      <p role="status">{message}</p>
      <AppointmentList
        appointments={items}
        servicesList={services}
        statusUpdatingId={null}
        onOpen={(id) => setMessage(`Detalhes do cliente ${id + 1} indisponíveis na demonstração.`)}
        onComplete={(id, payment) => change(id, "realizado", payment)}
        onCancel={(id) => change(id, "cancelado")}
        onReopen={(id) => change(id, "agendado")}
      />
    </main>
  );
}
