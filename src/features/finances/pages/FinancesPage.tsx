"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, FileText, LayoutDashboard, Plus, TrendingUp } from "lucide-react";
import { DashboardShell } from "@/src/features/dashboard/components/DashboardShell";
import { useAuth } from "@/src/features/shared/hooks/useAuth";
import { useFinanceSummary } from "@/src/features/finances/hooks/useFinanceSummary";
import { useFinanceServicesSummary } from "@/src/features/finances/hooks/useFinanceServicesSummary";
import { useFinanceClientAppointments } from "@/src/features/finances/hooks/useFinanceClientAppointments";
import { useBills } from "@/src/features/finances/hooks/useBills";
import { useRepasses } from "@/src/features/finances/hooks/useRepasses";
import { FinanceSummaryCards } from "@/src/features/finances/components/FinanceSummaryCards";
import { FinanceDesktopIndicators } from "@/src/features/finances/components/FinanceDesktopIndicators";
import { RepasseList } from "@/src/features/finances/components/RepasseList";
import { BillList } from "@/src/features/finances/components/BillList";
import { MonthSelectorModal } from "@/src/features/finances/components/MonthSelectorModal";
import { FinanceClientAppointmentsModal } from "@/src/features/finances/components/FinanceClientAppointmentsModal";
import { PaymentDistributionCard } from "@/src/features/finances/components/PaymentDistributionCard";
import { AppointmentsHeatmap } from "@/src/features/finances/components/AppointmentsHeatmap";
import { ResourceDistributionChart } from "@/src/features/finances/components/ResourceDistributionChart";
import { ServicesProfessionalDistributionCard } from "@/src/features/finances/components/ServicesProfessionalDistributionCard";
import { ServicesSummaryTable } from "@/src/features/finances/components/ServicesSummaryTable";
import { FabMenu } from "@/components/ui/FabMenu";
import { formatMonthParam, getMonthLabel, getPaymentTypeLabel, pieChartColors } from "@/src/features/finances/utils/finances";
import { FeedbackBanner } from "@/components/ui/FeedbackBanner";
import { getSellPaymentLabel } from "@/src/features/products/utils/products";
import { capitalizeFirstLetter } from "@/src/features/shared/utils/string";
import { formatCurrency } from "@/src/features/shared/utils/money";
import type { FinanceClientGroup } from "@/src/features/finances/types";

type Props = { firstName: string };

export function FinancesPage({ firstName }: Props) {
  void firstName;
  const router = useRouter();
  const { accessToken, fetchWithAuth, profilePic, userRole } = useAuth();
  const [month, setMonth] = useState(formatMonthParam(new Date()));
  const [monthModalOpen, setMonthModalOpen] = useState(false);
  const [monthYearInput, setMonthYearInput] = useState(month.slice(0, 4));
  const [monthValueInput, setMonthValueInput] = useState(month.slice(5, 7));
  const [monthError, setMonthError] = useState<string | null>(null);
  const [showFabOptions, setShowFabOptions] = useState(false);
  const [showAllBills, setShowAllBills] = useState(false);
  const [showPreviousRevenueInfo, setShowPreviousRevenueInfo] = useState(false);
  const [clientGroup, setClientGroup] = useState<FinanceClientGroup | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const finance = useFinanceSummary({ accessToken, fetchWithAuth, month });
  const servicesSummary = useFinanceServicesSummary({ accessToken, fetchWithAuth, month });
  const clientAppointments = useFinanceClientAppointments({ accessToken, fetchWithAuth });
  const bills = useBills({ accessToken, fetchWithAuth, month });
  const repasses = useRepasses({ accessToken, fetchWithAuth, month, userRole });
  const appointmentPaymentData =
    finance.summary?.appointments_by_payment_type?.map((entry) => ({
      name: getPaymentTypeLabel(entry.payment_type as never),
      raw: entry.payment_type,
      value: entry.total,
    })) ?? [];
  const sellPaymentData =
    finance.summary?.sell_by_payment_type?.map((entry) => ({
      name: getSellPaymentLabel(entry.transaction_payment),
      raw: entry.transaction_payment,
      value: entry.total,
    })) ?? [];
  const paymentResourceData =
    finance.summary?.payment_transactions_by_resource?.map((entry, index) => ({
      key: entry.money_resource ?? `resource-${index}`,
      label: entry.money_resource ? capitalizeFirstLetter(entry.money_resource) : "Sem origem",
      total: Number(entry.total ?? 0),
      count: Number(entry.count ?? 0),
      color: pieChartColors[index % pieChartColors.length],
    })) ?? [];
  const averageAppointmentsPerDayValue = Number(finance.summary?.appointments_average_per_day ?? 0);
  const averageAppointmentsPerDay = Number.isFinite(averageAppointmentsPerDayValue)
    ? averageAppointmentsPerDayValue
    : 0;
  const appointmentTicketAverage = finance.summary?.appointments_ticket_average ?? "0";
  const monthlyTicketAverage = finance.summary?.appointments_sell_ticket_average ?? "0";
  const expenseReferenceLabel = `${month.slice(5, 7)}-${month.slice(0, 4)}`;
  const previousMonthPeriodRevenue = finance.summary?.previous_month_period_revenue ?? null;
  const revenueDifferencePreviousMonthPeriod = finance.summary?.revenue_difference_previous_month_period ?? null;
  const revenueDifferenceValue = Number(revenueDifferencePreviousMonthPeriod ?? 0);
  const hasPreviousRevenueComparison = revenueDifferencePreviousMonthPeriod !== null;
  const revenueDifferenceTone = revenueDifferenceValue >= 0 ? "text-emerald-200" : "text-rose-200";
  const revenueDifferencePrefix = revenueDifferenceValue > 0 ? "+" : "";
  const revenueForecast = finance.summary?.forecast ?? null;
  const forecastConfidenceLabel = revenueForecast?.confidence === "medium" ? "Confiança média" : "Confiança baixa";
  const formatForecastAverage = (value: string) =>
    Number(value).toLocaleString("pt-BR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    });

  const years = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 6 }, (_, index) => String(currentYear + 1 - index));
  }, []);

  const applyMonth = () => {
    if (!monthYearInput || monthYearInput.length !== 4) {
      setMonthError("Informe o ano no formato YYYY.");
      return;
    }
    if (!monthValueInput) {
      setMonthError("Selecione o mês.");
      return;
    }
    setMonth(`${monthYearInput}-${monthValueInput}`);
    setMonthModalOpen(false);
    setMonthError(null);
  };

  const handleGenerateReport = async () => {
    try {
      const url = await finance.generateMonthlyReport();
      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setFeedback({ type: "error", message: err instanceof Error ? err.message : "Erro ao gerar relatório." });
    }
  };

  const openClientAppointments = (group: FinanceClientGroup) => {
    setClientGroup(group);
    void clientAppointments.load(group, month);
  };

  if (!finance.summary) {
    return (
      <DashboardShell activeTab="finances" profilePic={profilePic} userRole={userRole}>
        {finance.error ? (
          <div role="alert">
            <p>{finance.error}</p>
            <button type="button" onClick={() => window.location.reload()}>Tentar novamente</button>
          </div>
        ) : <p>Carregando indicadores…</p>}
      </DashboardShell>
    );
  }

  return (
    <DashboardShell activeTab="finances" profilePic={profilePic} userRole={userRole}>
      <div className="flex flex-col gap-5 pb-40">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.24em] text-white/35">Financeiro</p>
            <p className="mt-2 text-[2rem] font-medium tracking-tight text-white">{getMonthLabel(month)}</p>
          </div>
          <button
            type="button"
            onClick={() => setMonthModalOpen(true)}
            className="inline-flex items-center justify-center rounded-2xl border border-white/10 p-2 text-white/80"
            aria-label="Selecionar mês"
          >
            <Calendar className="h-5 w-5" />
          </button>
        </header>

        {feedback ? <FeedbackBanner message={feedback.message} type={feedback.type} /> : null}
        {finance.error ? <FeedbackBanner message={finance.error} type="error" /> : null}
        {servicesSummary.error ? <FeedbackBanner message={servicesSummary.error} type="error" /> : null}
        {bills.error ? <FeedbackBanner message={bills.error} type="error" /> : null}
        {repasses.error ? <FeedbackBanner message={repasses.error} type="error" /> : null}

        <section className="relative overflow-hidden rounded-[30px] border border-white/10 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.06),transparent_32%),linear-gradient(180deg,#0b0b0b,#060606)] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <div className="pointer-events-none absolute right-0 top-0 h-40 w-40 rounded-full bg-white/[0.03] blur-3xl" />
          <div className="relative z-10 flex flex-col md:flex-row items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.22em] text-white/45">Panorama do mês</p>
              <div className="mt-4 flex flex-wrap items-end gap-2">
                <span className="text-lg font-medium text-white/35">R$</span>
                <span className="text-[clamp(1.375rem,6.8vw,2.25rem)] font-medium tracking-tight text-emerald-300 sm:text-5xl">
                  {formatCurrency(finance.summary?.revenue ?? "0").replace(/^R\$\s?/, "")}
                </span>
              </div>
              {hasPreviousRevenueComparison ? (
                <button
                  type="button"
                  onClick={() => setShowPreviousRevenueInfo((current) => !current)}
                  onBlur={() => setShowPreviousRevenueInfo(false)}
                  className={`group relative mt-2 block text-left text-xs font-medium ${revenueDifferenceTone}`}
                  title={`Total faturado no mesmo período do mês anterior: ${formatCurrency(previousMonthPeriodRevenue ?? "0")}`}
                >
                  {revenueDifferencePrefix}
                  {formatCurrency(revenueDifferencePreviousMonthPeriod ?? "0")}
                  <span className="ml-1 text-white/38">vs mesmo período anterior</span>
                  <span
                    className={`pointer-events-none absolute left-0 top-full z-20 mt-2 w-max max-w-[min(260px,100%)] rounded-2xl border border-white/10 bg-[#111] px-3 py-2 text-xs text-white/75 shadow-xl transition ${
                      showPreviousRevenueInfo ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    Total faturado no mesmo período anterior:{" "}
                    <span className="font-semibold text-white">
                      {formatCurrency(previousMonthPeriodRevenue ?? "0")}
                    </span>
                  </span>
                </button>
              ) : null}
              {revenueForecast ? (
                <div className="mt-4 max-w-xl border-l border-emerald-300/30 pl-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-200/80">
                      <TrendingUp className="h-3.5 w-3.5" />
                      Previsão de fechamento
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-white/50">
                      {forecastConfidenceLabel}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-2">
                    <p className="text-2xl font-semibold tracking-tight text-white">
                      {formatCurrency(revenueForecast.projected_revenue)}
                    </p>
                    <div className="border-l border-rose-300/20 pl-3">
                      <p className="text-[9px] font-medium uppercase tracking-[0.14em] text-rose-200/50">
                        Despesa possível
                      </p>
                      <p className="mt-0.5 text-base font-semibold tracking-tight text-rose-300">
                        {formatCurrency(revenueForecast.projected_expenses)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-white/58">
                    Faixa provável: {formatCurrency(revenueForecast.lower_bound)} – {formatCurrency(revenueForecast.upper_bound)}
                  </p>
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-2 border-t border-white/[0.07] pt-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.13em] text-white/35">
                        Atendimentos possíveis
                      </p>
                      <p className="mt-1 text-sm font-semibold tabular-nums text-white/85">
                        {revenueForecast.projected_appointments}
                        <span className="ml-1.5 text-[11px] font-normal text-white/38">
                          faixa {revenueForecast.appointments_lower_bound}–{revenueForecast.appointments_upper_bound}
                        </span>
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-[0.13em] text-white/35">
                        Média diária possível
                      </p>
                      <p className="mt-1 text-sm font-semibold tabular-nums text-white/85">
                        {formatForecastAverage(revenueForecast.projected_daily_average)}
                        <span className="ml-1 text-[11px] font-normal text-white/38">/dia</span>
                        <span className="ml-1.5 block text-[11px] font-normal text-white/38 sm:inline">
                          faixa {formatForecastAverage(revenueForecast.daily_average_lower_bound)}–
                          {formatForecastAverage(revenueForecast.daily_average_upper_bound)}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
              <p className="mt-3 text-sm text-white/72">
                Despesa em {expenseReferenceLabel}:{" "}
                <span className="text-rose-300">
                  {formatCurrency(finance.summary?.expenses ?? "0")}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center md:flex-col md:items-end gap-2">
              <button
                type="button"
                onClick={handleGenerateReport}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-white/75 transition hover:border-white/25 hover:bg-white/[0.07]"
              >
                <FileText className="h-3.5 w-3.5" />
                {finance.reportLoading ? "Gerando..." : "Relatório"}
              </button>
              <span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-[11px] font-medium text-white/55">
                {finance.summary?.appointments_count ?? 0} atendimentos
              </span>
            </div>
          </div>
        </section>

        <div className="lg:hidden">
          <FinanceSummaryCards
            summary={finance.summary}
            onNewClientsClick={() => openClientAppointments("new")}
            onReturningClientsClick={() => openClientAppointments("returning")}
            onSalesClick={() => router.push("/dashboard/produtos/vendas/dashboard")}
          />
        </div>

        <FinanceDesktopIndicators
          summary={finance.summary}
          averageAppointmentsPerDay={averageAppointmentsPerDay}
          appointmentTicketAverage={appointmentTicketAverage}
          monthlyTicketAverage={monthlyTicketAverage}
          onNewClientsClick={() => openClientAppointments("new")}
          onReturningClientsClick={() => openClientAppointments("returning")}
          onSalesClick={() => router.push("/dashboard/produtos/vendas/dashboard")}
        />

        <AppointmentsHeatmap
          month={month}
          entries={finance.summary?.appointments_by_day_hour ?? []}
        />

        <section className="rounded-[30px] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.05),rgba(255,255,255,0.02))] p-5 shadow-card text-white lg:hidden">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-white/40">Médias</p>
            <p className="mt-1 text-lg font-semibold">Indicadores do período</p>
          </div>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl border border-white/10 bg-black/15 p-3 sm:p-4">
              <p className="text-[11px] uppercase tracking-[0.18em] text-white/35">Ticket médio</p>
              <p className="mt-2 text-base font-semibold text-white sm:text-lg">
                {formatCurrency(appointmentTicketAverage)}
              </p>
              <p className="mt-1 text-xs text-white/55">Somente atendimentos</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/15 p-3 sm:p-4">
              <p className="text-[11px] uppercase tracking-[0.18em] text-white/35">Ticket total</p>
              <p className="mt-2 text-base font-semibold text-white sm:text-lg">
                {formatCurrency(monthlyTicketAverage)}
              </p>
              <p className="mt-1 text-xs text-white/55">Atendimentos e vendas</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/15 p-3 sm:p-4">
              <p className="text-[11px] uppercase tracking-[0.18em] text-white/35">Média diária</p>
              <p className="mt-2 text-base font-semibold text-white sm:text-lg">
                {averageAppointmentsPerDay.toFixed(2).replace(".", ",")}
              </p>
              <p className="mt-1 text-xs text-white/55">Atendimentos por dia</p>
            </div>
          </div>
        </section>

        <section className="hidden lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(380px,0.72fr)] lg:gap-4">
          <ServicesProfessionalDistributionCard
            items={servicesSummary.summary?.professionals ?? []}
            loading={servicesSummary.loading}
          />
          <ServicesSummaryTable
            items={servicesSummary.summary?.services ?? []}
            loading={servicesSummary.loading}
          />
        </section>

        <PaymentDistributionCard
          servicesData={appointmentPaymentData}
          salesData={sellPaymentData}
        />

        <section className="space-y-4 lg:hidden">
          <ServicesProfessionalDistributionCard
            items={servicesSummary.summary?.professionals ?? []}
            loading={servicesSummary.loading}
          />
          <ServicesSummaryTable
            items={servicesSummary.summary?.services ?? []}
            loading={servicesSummary.loading}
          />
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <RepasseList
            repasses={repasses.repasses}
            recalculating={repasses.recalculating}
            onRecalculate={async () => {
              try {
                await repasses.recalculate();
                setFeedback({ type: "success", message: "Repasses atualizados com sucesso." });
              } catch (err) {
                setFeedback({ type: "error", message: err instanceof Error ? err.message : "Erro ao recalcular repasses." });
              }
            }}
            onRepasseClick={(id) => router.push(`/dashboard/financeiro/repasses/${id}`)}
          />

          <BillList
            bills={bills.bills}
            showAll={showAllBills}
            onToggleShowAll={() => setShowAllBills((previous) => !previous)}
            onBillClick={(id) => router.push(`/dashboard/financeiro/contas/${id}`)}
          />
        </section>

        <ResourceDistributionChart items={paymentResourceData} />

        <FabMenu
          open={showFabOptions}
          onToggle={() => setShowFabOptions((previous) => !previous)}
          options={[
            { label: "Dashboard financeiro", icon: LayoutDashboard, onClick: () => router.push("/dashboard/financeiro/dashboard") },
            { label: finance.reportLoading ? "Gerando..." : "Gerar relatório", icon: FileText, onClick: handleGenerateReport },
            { label: "Criar conta", icon: Plus, onClick: () => router.push("/dashboard/financeiro/contas/nova") },
          ]}
        />

        <MonthSelectorModal
          open={monthModalOpen}
          yearValue={monthYearInput}
          monthValue={monthValueInput}
          years={years}
          error={monthError}
          onClose={() => setMonthModalOpen(false)}
          onApply={applyMonth}
          onYearChange={setMonthYearInput}
          onMonthChange={setMonthValueInput}
        />

        <FinanceClientAppointmentsModal
          open={clientGroup !== null}
          group={clientGroup}
          data={clientAppointments.data}
          loading={clientAppointments.loading}
          error={clientAppointments.error}
          onClose={() => setClientGroup(null)}
        />
      </div>
    </DashboardShell>
  );
}
