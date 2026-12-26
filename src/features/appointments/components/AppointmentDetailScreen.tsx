"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  ArrowRight,
  CalendarClock,
  ChevronLeft,
  History,
  Loader2,
  PenSquare,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { AppointmentConflictModal } from "./AppointmentConflictModal";
import { Modal } from "@/components/ui/Modal";
import { formatCurrency } from "@/src/features/shared/utils/money";
import { capitalizeFirstLetter } from "@/src/features/shared/utils/string";
import { getPaymentTypeLabel } from "@/src/features/finances/utils/finances";
import type { PaymentType } from "@/src/shared/types/payment";
import type { AppointmentStatus } from "@/src/features/appointments/types";
import { useAppointmentDetail } from "@/src/features/appointments/hooks/useAppointmentDetail";
import { ClientLastAppointmentCard } from "./ClientLastAppointmentCard";

type AppointmentDetailScreenProps = {
  appointmentId: number | null;
  detailState: ReturnType<typeof useAppointmentDetail>;
  onBack: () => void;
  onEdit?: () => void;
  onCutDetails?: () => void;
};

const appointmentStatusOptions: { value: AppointmentStatus; label: string }[] = [
  { value: "agendado", label: "Agendado" },
  { value: "iniciado", label: "Iniciado" },
  { value: "realizado", label: "Realizado" },
  { value: "cancelado", label: "Cancelado" },
];

const formatDateTime = (value?: string | null, fallback = "Não informado") => {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export function AppointmentDetailScreen({
  appointmentId,
  detailState,
  onBack,
  onEdit,
  onCutDetails,
}: AppointmentDetailScreenProps) {
  const router = useRouter();
  const {
    appointmentDetail,
    appointmentDetailLoading,
    appointmentDetailError,
    appointmentStatusUpdating,
    showAppointmentCancelModal,
    refreshAppointmentDetail,
    updateAppointmentStatus,
    openAppointmentCancelModal,
    closeAppointmentCancelModal,
    confirmAppointmentCancel,
  } = detailState;

  const detailProfessionalServiceMap = useMemo(
    () => new Map((appointmentDetail?.professional_services ?? []).map((item) => [item.service, item])),
    [appointmentDetail?.professional_services],
  );

  const detail = appointmentDetail;
  const clientName = detail?.client_name ?? "Cliente não informado";
  const clientProfile = detail?.client_profile ?? null;
  const professionalName = detail?.professional_name ?? "Profissional não informado";
  const appointmentOriginLabel = detail?.appointment_origin
    ? detail.appointment_origin === "schedule_system"
      ? "Sistema cliente"
      : detail.appointment_origin === "presencial"
        ? "Presencial"
        : capitalizeFirstLetter(detail.appointment_origin)
    : "Não informado";
  const paymentLabel = getPaymentTypeLabel(detail?.payment_type as PaymentType);
  const statusValue = detail?.status as AppointmentStatus | undefined;
  const appointmentTipsLabel = formatCurrency(detail?.tips ?? "0");
  const completedAppointmentsTotal = detail?.client_completed_appointments_total ?? 0;
  const completedAppointmentsCurrentMonth =
    detail?.client_completed_appointments_current_month_total ?? 0;
  const lastCompletedAppointmentId = detail?.client_last_completed_appointment_id ?? null;
  const lastCompletedAppointmentDateLabel = formatDateTime(
    detail?.client_last_completed_appointment_date,
  );

  return (
    <div className="flex flex-col gap-5 pb-24">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white/70 transition hover:border-white/40 hover:text-white"
          onClick={onBack}
          aria-label="Voltar para agenda"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="flex-1 text-center">
          <p className="text-sm text-white/60">Agendamento #{appointmentId ?? "-"}</p>
          <p className="text-2xl font-semibold">{clientName}</p>
          <p className="mt-1 text-xs font-medium tracking-[0.14em] text-zinc-100/70 uppercase">
            {completedAppointmentsTotal} atendimento{completedAppointmentsTotal === 1 ? "" : "s"},{" "}
            {completedAppointmentsCurrentMonth} nesse m{"ê"}s
          </p>
        </div>
        <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
          {onCutDetails ? (
            <button
              type="button"
              onClick={onCutDetails}
              disabled={!detail || appointmentDetailLoading}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 px-4 py-2 text-sm font-semibold text-white/80 transition hover:border-white/40 hover:text-white disabled:opacity-60"
            >
              Detalhes do corte
            </button>
          ) : null}
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              disabled={!detail || appointmentDetailLoading}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/10 px-4 py-2 text-sm font-semibold text-white/80 transition hover:border-white/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <PenSquare className="h-4 w-4" />
              Editar atendimento
            </button>
          ) : null}
        </div>
      </header>

      {appointmentDetailLoading && !detail ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-3xl border border-white/5 bg-[#0b0b0b] p-10 text-white/70">
          <Loader2 className="h-6 w-6 animate-spin" />
          <p className="mt-3 text-sm">Carregando agendamento...</p>
        </div>
      ) : null}

      {appointmentDetailError && !detail ? (
        <div className="space-y-3 rounded-3xl border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-100">
          <p>{appointmentDetailError}</p>
          <button
            type="button"
            onClick={refreshAppointmentDetail}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/20 px-4 py-2 text-xs font-semibold text-white/80"
          >
            <RefreshCw className="h-4 w-4" />
            Tentar novamente
          </button>
        </div>
      ) : null}

      {appointmentDetailError && detail ? (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">
          {appointmentDetailError}
        </div>
      ) : null}

      {detail ? (
        <>
          <section className="space-y-4 rounded-3xl border border-white/5 bg-[#0b0b0b] p-5">
            <div>
              <p className="text-sm text-white/60">Status</p>
              <p className="text-lg font-semibold">Atualize a situação do atendimento</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {appointmentStatusOptions.map((option) => {
                const isActive = option.value === statusValue;
                return (
                  <button
                    type="button"
                    key={option.value}
                    onClick={() => {
                      if (option.value === "cancelado") {
                        if (statusValue === "cancelado") {
                          return;
                        }
                        openAppointmentCancelModal();
                        return;
                      }
                      void updateAppointmentStatus(option.value);
                    }}
                    disabled={appointmentStatusUpdating || appointmentDetailLoading}
                    className={`rounded-2xl px-4 py-2 text-sm font-semibold transition ${
                      isActive ? "bg-white text-black" : "bg-white/10 text-white/70"
                    } disabled:cursor-not-allowed disabled:opacity-60`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-4 rounded-3xl border border-white/5 bg-[#0b0b0b] p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <button
                type="button"
                disabled={!clientProfile}
                onClick={() => {
                  if (clientProfile) router.push(`/dashboard/usuarios/${clientProfile.id}`);
                }}
                className="group -m-2 flex items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-white/[0.055] disabled:cursor-default disabled:hover:bg-transparent"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/[0.06]">
                  {clientProfile?.profile_pic ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={clientProfile.profile_pic}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserRound className="h-4 w-4 text-white/45" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <p className="text-xs uppercase tracking-wide text-white/50">Cliente</p>
                  <span className="flex items-center gap-2">
                    <span className="truncate text-base font-semibold text-white">{clientName}</span>
                    {clientProfile ? (
                      <ArrowRight className="h-4 w-4 text-white/35 transition group-hover:translate-x-0.5 group-hover:text-white" />
                    ) : null}
                  </span>
                  {clientProfile ? (
                    <span className="text-xs text-white/45">Abrir perfil completo</span>
                  ) : null}
                </span>
              </button>
              <div>
                <p className="text-xs uppercase tracking-wide text-white/50">Profissional</p>
                <p className="text-base font-semibold text-white">{professionalName}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-white/50">Data e hora</p>
                <p className="text-base font-semibold text-white">{formatDateTime(detail.date_time, "--/--/----")}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-white/50">Pagamento</p>
                <p className="text-base font-semibold text-white">{paymentLabel}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-white/50">Valor pago</p>
                <p className="text-base font-semibold text-white">{formatCurrency(detail.price_paid ?? "0")}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-white/50">Desconto</p>
                <p className="text-base font-semibold text-white">
                  {detail.discount ? `${detail.discount}%` : "Sem desconto"}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-white/50">Gorjeta</p>
                <p className="text-base font-semibold text-white">{appointmentTipsLabel}</p>
              </div>
            </div>
          </section>

          {detail.was_rescheduled ? (
            <section className="overflow-hidden rounded-3xl border border-amber-300/20 bg-amber-300/[0.055]">
              <div className="flex items-start gap-3 border-b border-amber-200/10 px-5 py-4">
                <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-amber-200/10 text-amber-100">
                  <History className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-amber-50">Horário alterado</p>
                  <p className="mt-0.5 text-xs text-amber-50/55">
                    {detail.reschedule_count ?? detail.reschedule_history?.length ?? 0} remarcação(ões)
                    registrada(s)
                  </p>
                </div>
              </div>
              <ol className="space-y-0 px-5 py-2">
                {(detail.reschedule_history ?? []).map((change) => (
                  <li
                    key={change.id}
                    className="grid gap-2 border-b border-white/[0.06] py-4 last:border-0 sm:grid-cols-[1fr_auto_1fr] sm:items-center"
                  >
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/35">Antes</p>
                      <p className="mt-1 text-sm font-medium text-white/70">
                        {formatDateTime(change.previous_date_time)}
                      </p>
                    </div>
                    <CalendarClock className="hidden h-4 w-4 text-amber-100/55 sm:block" />
                    <div className="sm:text-right">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-100/55">Novo horário</p>
                      <p className="mt-1 text-sm font-semibold text-amber-50">
                        {formatDateTime(change.new_date_time)}
                      </p>
                      <p className="mt-1 text-xs text-white/35">
                        {change.changed_by?.name ?? "Alteração do sistema"} · {formatDateTime(change.changed_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="space-y-3 rounded-3xl border border-white/5 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-white/60">Serviços</p>
                <p className="text-lg font-semibold">Itens do atendimento</p>
              </div>
              <span className="text-xs text-white/60">{detail.services.length} item(ns)</span>
            </div>
            {detail.services.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-center text-sm text-white/60">
                Nenhum serviço associado.
              </p>
            ) : (
              <ul className="space-y-2">
                {detail.services.map((service) => {
                  const professionalService = detailProfessionalServiceMap.get(service.id);
                  const serviceTips = professionalService?.tips;
                  return (
                    <li
                      key={`detail-service-${service.id}`}
                      className="flex items-center justify-between rounded-2xl border border-white/10 px-4 py-3"
                    >
                      <div>
                        <p className="font-semibold">{service.name}</p>
                        <p className="text-xs text-white/60">{service.category_name}</p>
                        {professionalService?.professional_name ? (
                          <p className="text-xs text-white/60">
                            Profissional:{" "}
                            <span className="text-white">{professionalService.professional_name}</span>
                          </p>
                        ) : null}
                        {serviceTips ? (
                          <p className="text-xs text-white/60">
                            Gorjeta: <span className="text-white">{formatCurrency(serviceTips)}</span>
                          </p>
                        ) : null}
                      </div>
                      <span className="text-xs text-white/50">#{service.id}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="space-y-3 rounded-3xl border border-white/5 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-white/60">Vendas</p>
                <p className="text-lg font-semibold">Produtos vinculados</p>
              </div>
              <span className="text-xs text-white/60">{detail.sells?.length ?? 0} item(ns)</span>
            </div>
            {detail.sells && detail.sells.length > 0 ? (
              <ul className="space-y-2">
                {detail.sells.map((sale) => {
                  const saleDate = sale.date_of_transaction
                    ? new Date(sale.date_of_transaction).toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })
                    : "--/--/----";
                  const sellPaymentLabel =
                    getPaymentTypeLabel(sale.transaction_payment as PaymentType) ||
                    capitalizeFirstLetter(sale.transaction_payment);
                  return (
                    <li
                      key={`appointment-sell-${sale.id}`}
                      className="space-y-2 rounded-2xl border border-white/10 px-4 py-3 text-sm text-white/80"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold">{sale.product_name ?? "Produto"}</p>
                          <p className="text-xs text-white/60">
                            {sale.quantity} un • {sellPaymentLabel}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-white">
                            {formatCurrency(sale.price ?? "0")}
                          </p>
                          <p className="text-xs text-white/60">{saleDate}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
                        <span>Vendedor: {sale.user_name ?? "Não informado"}</span>
                        {sale.money_resource ? (
                          <span>Origem: {capitalizeFirstLetter(sale.money_resource)}</span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-white/10 px-4 py-4 text-center text-sm text-white/60">
                Nenhuma venda vinculada.
              </p>
            )}
          </section>

          <section className="space-y-2 rounded-3xl border border-white/5 bg-[#0b0b0b] p-5">
            <p className="text-sm text-white/60">Observações</p>
            <p className="rounded-2xl border border-white/10 px-4 py-3 text-sm text-white/80">
              {detail.observations && detail.observations.trim().length > 0
                ? detail.observations
                : "Nenhuma observação registrada."}
            </p>
          </section>

          <section className="space-y-3 rounded-3xl border border-white/5 bg-[#0b0b0b] p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-white/60">Corte</p>
                <p className="text-lg font-semibold">{detail.cut_type_name ?? "Tipo não informado"}</p>
              </div>
              {onCutDetails ? <button type="button" onClick={onCutDetails} className="rounded-xl border border-white/15 px-3 py-2 text-xs font-semibold text-white/80">Editar detalhes</button> : null}
            </div>
            <p className="whitespace-pre-wrap text-sm text-white/75">{detail.cut_details?.trim() || "Nenhum detalhe registrado."}</p>
            {detail.cut_photos?.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {detail.cut_photos.map((photo) => (
                  <a key={photo.id} href={photo.image} target="_blank" rel="noreferrer">
                    <Image src={photo.image} alt="Foto do corte" width={240} height={160} unoptimized className="h-32 w-full rounded-xl object-cover" />
                  </a>
                ))}
              </div>
            ) : null}
          </section>

          {lastCompletedAppointmentId ? (
            <ClientLastAppointmentCard
              dateLabel={lastCompletedAppointmentDateLabel}
              onOpen={() => router.push(`/dashboard/agenda/${lastCompletedAppointmentId}`)}
            />
          ) : null}

          <section className="rounded-3xl border border-white/5 bg-[#0b0b0b] p-5 text-sm text-white/70">
            <p>
              Criado em: <span className="font-semibold text-white">{formatDateTime(detail.created_at)}</span>
            </p>
            <p className="mt-1">
              Atualizado em:{" "}
              <span className="font-semibold text-white">{formatDateTime(detail.updated_at)}</span>
            </p>
            <p className="mt-1">
              Origem do agendamento:{" "}
              <span className="font-semibold text-white">{appointmentOriginLabel}</span>
            </p>
          </section>
        </>
      ) : null}

      <AppointmentConflictModal
        conflicts={detailState.statusConflicts}
        saving={appointmentStatusUpdating}
        onClose={detailState.closeStatusConflict}
        onConfirm={detailState.confirmStatusConflict}
        backLabel="Voltar"
      />

      <Modal
        open={showAppointmentCancelModal}
        onClose={closeAppointmentCancelModal}
        title="Confirmar cancelamento"
        subtitle="Agendamento"
      >
        <div className="space-y-4 text-sm text-white/80">
          <p>Deseja cancelar este agendamento?</p>
          <p className="text-xs text-white/50">Essa ação altera o status para cancelado.</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={closeAppointmentCancelModal}
              className="rounded-2xl border border-white/10 px-4 py-2 text-sm text-white/80"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={() => void confirmAppointmentCancel()}
              disabled={appointmentStatusUpdating || appointmentDetailLoading}
              className="rounded-2xl bg-red-500 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70"
            >
              Confirmar cancelamento
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
