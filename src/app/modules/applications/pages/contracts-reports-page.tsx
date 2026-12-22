import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import {
  BarChart3,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  FileClock,
  FilterX,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  MetricCard,
  PageHeader,
  PageShell,
} from "@/app/modules/_components/page-shell";
import { formatCurrency, formatDate, formatDocument } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  getContractSummaryDetails,
  getContractsSummary,
  type ContractSummaryCategory,
} from "@/services/contracts";

function getCurrentMonthValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(monthValue: string) {
  const [year, month] = monthValue.split("-");
  if (!year || !month) return monthValue;
  const date = new Date(Number(year), Number(month) - 1, 1);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(date);
}

type DetailModalState = {
  category: ContractSummaryCategory;
  title: string;
  subtitle: string;
} | null;

type ChartMetricFilter =
  | "ALL"
  | "ACTIVE_MONTH"
  | "ACTIVE_CONSOLIDATED"
  | "APPROVED_NOT_SIGNED"
  | "REJECTED";

const CHART_METRIC_OPTIONS: {
  id: ChartMetricFilter;
  label: string;
  barClass: string;
  dotClass: string;
  textClass: string;
}[] = [
  {
    id: "ALL",
    label: "Todas",
    barClass: "bg-primary",
    dotClass: "bg-stone-500",
    textClass: "text-foreground",
  },
  {
    id: "ACTIVE_MONTH",
    label: "Ativos (Mês)",
    barClass: "bg-emerald-500",
    dotClass: "bg-emerald-500",
    textClass: "text-emerald-700",
  },
  {
    id: "ACTIVE_CONSOLIDATED",
    label: "Consolidado",
    barClass: "bg-primary",
    dotClass: "bg-primary",
    textClass: "text-primary",
  },
  {
    id: "APPROVED_NOT_SIGNED",
    label: "Aprovados",
    barClass: "bg-amber-500",
    dotClass: "bg-amber-500",
    textClass: "text-amber-700",
  },
  {
    id: "REJECTED",
    label: "Reprovados",
    barClass: "bg-rose-500",
    dotClass: "bg-rose-500",
    textClass: "text-rose-700",
  },
];

const STATUS_LABELS: Record<string, string> = {
  WAITING_CONTRACT_DATA: "Aguardando dados do contrato",
  WAITING_ADMIN_CONTRACT: "Aguardando geração do contrato",
  CONTRACT_GENERATED: "Contrato gerado",
  WAITING_REAL_ESTATE_RETURN: "Aguardando retorno da imobiliária",
  REJECTED: "Reprovada",
  ADMIN_REJECTED: "Reprovada (Admin)",
};

const SIGNATURE_LABELS: Record<string, string> = {
  NOT_SENT: "Não enviado",
  ENVELOPE_CREATED: "Envelope criado",
  SENT: "Enviado p/ assinatura",
  PARTIALLY_SIGNED: "Parcialmente assinado",
  SIGNED: "Assinado",
  ACTION_REQUIRED: "Ação necessária",
};

export function ContractsReportsPage({ isAdmin = false }: { isAdmin?: boolean }) {
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthValue);
  const [selectedClientId, setSelectedClientId] = useState<string>("ALL");
  const [chartMetric, setChartMetric] = useState<ChartMetricFilter>("ALL");
  const [detailModal, setDetailModal] = useState<DetailModalState>(null);
  const basePath = isAdmin ? "/admin" : "/real_estate";

  const activeRequesterId =
    selectedClientId !== "ALL" ? selectedClientId : undefined;

  const { data: summaryData, isLoading } = useQuery({
    queryKey: ["contracts-summary", selectedMonth, isAdmin],
    queryFn: () => getContractsSummary({ month: selectedMonth }),
  });

  const { data: clientScopedSummary } = useQuery({
    queryKey: [
      "contracts-summary-client",
      selectedMonth,
      activeRequesterId,
      isAdmin,
    ],
    queryFn: () =>
      getContractsSummary({
        month: selectedMonth,
        requesterId: activeRequesterId,
      }),
    enabled: Boolean(activeRequesterId),
  });

  const { data: detailData, isLoading: isLoadingDetails } = useQuery({
    queryKey: [
      "contracts-summary-details",
      detailModal?.category,
      selectedMonth,
      activeRequesterId,
    ],
    queryFn: () =>
      getContractSummaryDetails({
        category: detailModal!.category,
        month: selectedMonth,
        requesterId: activeRequesterId,
      }),
    enabled: Boolean(detailModal),
  });

  const byClient = summaryData?.byClient ?? [];
  const getMetricValue = (
    client: (typeof byClient)[number],
    metric: Exclude<ChartMetricFilter, "ALL">,
  ) => {
    if (metric === "ACTIVE_MONTH") return client.activeMonth;
    if (metric === "ACTIVE_CONSOLIDATED") return client.activeConsolidated;
    if (metric === "APPROVED_NOT_SIGNED") return client.approvedNotSigned;
    return client.rejected;
  };
  const sortedClients =
    chartMetric === "ALL"
      ? byClient
      : [...byClient].sort(
          (a, b) =>
            getMetricValue(b, chartMetric) - getMetricValue(a, chartMetric),
        );
  const maxBarValue = Math.max(
    1,
    ...(chartMetric === "ALL"
      ? byClient.flatMap((c) => [
          c.activeMonth,
          c.activeConsolidated,
          c.approvedNotSigned,
          c.rejected,
        ])
      : byClient.map((c) => getMetricValue(c, chartMetric))),
  );
  const selectedClientSummary = activeRequesterId
    ? byClient.find((c) => c.id === activeRequesterId)
    : undefined;
  const monthlySeries =
    (activeRequesterId
      ? clientScopedSummary?.monthlySeries
      : summaryData?.monthlySeries) ?? [];
  const maxMonthlyGenerated = Math.max(
    1,
    ...monthlySeries.map((m) => m.generated),
  );
  const displayedTotals = selectedClientSummary
    ? {
        activeMonth: selectedClientSummary.activeMonth,
        activeConsolidated: selectedClientSummary.activeConsolidated,
        approvedNotSigned: selectedClientSummary.approvedNotSigned,
        rejected: selectedClientSummary.rejected,
      }
    : (summaryData?.totals ?? {
        activeMonth: 0,
        activeConsolidated: 0,
        approvedNotSigned: 0,
        rejected: 0,
      });

  return (
    <PageShell className="max-w-full">
      <Helmet title="Relatórios de Contratos | Doculoc" />

      <PageHeader
        eyebrow="CONTRATOS • RELATÓRIOS"
        title="Relatórios de Contratos"
        description="Acompanhe contratos ativos no mês e consolidado, aprovados não assinados e reprovados no geral e por cliente."
      />

      {/* Filtros de Mês e Cliente */}
      <div className="flex flex-col gap-3 rounded-2xl border bg-white/85 p-4 shadow-sm backdrop-blur sm:flex-row sm:items-end sm:justify-between sm:rounded-3xl">
        <div className="grid w-full gap-3 sm:grid-cols-2 lg:max-w-xl">
          <div className="space-y-1">
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Calendar className="size-3.5" />
              Mês de referência
            </label>
            <Input
              type="month"
              className="h-10 bg-white"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
            />
          </div>

          {isAdmin || byClient.length > 1 ? (
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Building2 className="size-3.5" />
                Cliente (Imobiliária)
              </label>
              <Select
                value={selectedClientId}
                onValueChange={setSelectedClientId}
              >
                <SelectTrigger className="h-10 bg-white">
                  <SelectValue placeholder="Todos os clientes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos os clientes (Geral)</SelectItem>
                  {byClient.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>

        {selectedClientId !== "ALL" ||
        selectedMonth !== getCurrentMonthValue() ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 gap-1.5 text-xs text-muted-foreground"
            onClick={() => {
              setSelectedClientId("ALL");
              setSelectedMonth(getCurrentMonthValue());
            }}
          >
            <FilterX className="size-3.5" />
            Limpar filtros
          </Button>
        ) : null}
      </div>

      {/* Cards de Indicadores (clicáveis) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Ativos no Mês"
          value={isLoading ? "..." : displayedTotals.activeMonth}
          description={`Assinados em ${formatMonthLabel(selectedMonth)}`}
          icon={<CheckCircle2 className="size-4.5 text-emerald-600" />}
          onClick={() =>
            setDetailModal({
              category: "ACTIVE_MONTH",
              title: "Contratos Ativos no Mês",
              subtitle: `Contratos assinados em ${formatMonthLabel(selectedMonth)}`,
            })
          }
        />
        <MetricCard
          label="Ativos Consolidado"
          value={isLoading ? "..." : displayedTotals.activeConsolidated}
          description="Total de contratos assinados"
          icon={<ShieldCheck className="size-4.5 text-primary" />}
          onClick={() =>
            setDetailModal({
              category: "ACTIVE_CONSOLIDATED",
              title: "Contratos Ativos Consolidado",
              subtitle: "Todos os contratos 100% assinados",
            })
          }
        />
        <MetricCard
          label="Aprovados (Não Assinados)"
          value={isLoading ? "..." : displayedTotals.approvedNotSigned}
          description="Aguardando geração ou assinatura"
          icon={<FileClock className="size-4.5 text-amber-600" />}
          onClick={() =>
            setDetailModal({
              category: "APPROVED_NOT_SIGNED",
              title: "Aprovados (Não Assinados)",
              subtitle:
                "Propostas aprovadas aguardando preenchimento, geração ou assinatura",
            })
          }
        />
        <MetricCard
          label="Reprovados"
          value={isLoading ? "..." : displayedTotals.rejected}
          description="Análises reprovadas"
          icon={<XCircle className="size-4.5 text-rose-600" />}
          onClick={() =>
            setDetailModal({
              category: "REJECTED",
              title: "Contratos / Análises Reprovadas",
              subtitle: "Propostas reprovadas na análise automática ou manual",
            })
          }
        />
      </div>

      {/* Gráfico Geral de Barras Empilhadas por Mês */}
      {monthlySeries.length > 0 ? (
        <div className="rounded-3xl border bg-white/85 shadow-sm backdrop-blur overflow-hidden">
          <div className="flex flex-col gap-3 border-b px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <BarChart3 className="size-4.5 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">
                  Evolução Mensal de Contratos
                </h2>
                <Badge variant="secondary" className="rounded-full text-[11px]">
                  {selectedClientSummary ? selectedClientSummary.name : "Geral"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Barras empilhadas por mês de geração • a altura total representa os novos contratos gerados
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-emerald-500" />
                Ativos
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-amber-500" />
                Gerados (Não Assinados)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-rose-500" />
                Declinados
              </span>
            </div>
          </div>

          <div className="p-5 overflow-x-auto">
            <div className="min-w-[640px]">
              <div className="relative h-60 flex items-end gap-2 sm:gap-3 pt-6 pb-2 border-b border-stone-200">
                {/* Linhas de grade horizontais */}
                {[0.25, 0.5, 0.75, 1].map((step) => (
                  <div
                    key={step}
                    className="pointer-events-none absolute inset-x-0 border-t border-dashed border-stone-200/80"
                    style={{ bottom: `${step * 82}%` }}
                  />
                ))}

                {monthlySeries.map((item) => {
                  const totalHeightPct =
                    item.generated > 0
                      ? Math.max(8, (item.generated / maxMonthlyGenerated) * 82)
                      : 0;
                  const activePct =
                    item.generated > 0
                      ? (item.active / item.generated) * 100
                      : 0;
                  const notSignedPct =
                    item.generated > 0
                      ? (item.notSigned / item.generated) * 100
                      : 0;
                  const declinedPct =
                    item.generated > 0
                      ? (item.declined / item.generated) * 100
                      : 0;
                  const isCurrentMonth = item.month === selectedMonth;

                  return (
                    <button
                      key={item.month}
                      type="button"
                      onClick={() => setSelectedMonth(item.month)}
                      title={`${item.label} — Novos gerados: ${item.generated} | Ativos: ${item.active} | Gerados (Não assinados): ${item.notSigned} | Declinados: ${item.declined}`}
                      className={cn(
                        "group relative flex-1 h-full flex flex-col items-center justify-end cursor-pointer rounded-xl px-1 transition-colors",
                        isCurrentMonth
                          ? "bg-primary/5"
                          : "hover:bg-stone-50/80",
                      )}
                    >
                      {/* Total de novos gerados no topo da barra */}
                      <span
                        className={cn(
                          "mb-1 text-[11px] font-bold tabular-nums",
                          item.generated > 0
                            ? "text-foreground"
                            : "text-muted-foreground/40",
                        )}
                      >
                        {item.generated}
                      </span>

                      {/* Barra empilhada */}
                      <div
                        className="w-full max-w-[38px] flex flex-col-reverse overflow-hidden rounded-t-lg transition-all duration-500 shadow-xs"
                        style={{ height: `${totalHeightPct}%` }}
                      >
                        {item.active > 0 ? (
                          <div
                            className="w-full bg-emerald-500 transition-all duration-300 group-hover:brightness-105"
                            style={{ height: `${activePct}%` }}
                          />
                        ) : null}
                        {item.notSigned > 0 ? (
                          <div
                            className="w-full bg-amber-500 transition-all duration-300 group-hover:brightness-105"
                            style={{ height: `${notSignedPct}%` }}
                          />
                        ) : null}
                        {item.declined > 0 ? (
                          <div
                            className="w-full bg-rose-500 transition-all duration-300 group-hover:brightness-105"
                            style={{ height: `${declinedPct}%` }}
                          />
                        ) : null}
                      </div>

                      {/* Tooltip flutuante no hover */}
                      <div className="pointer-events-none absolute -top-2 left-1/2 z-20 hidden -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl border bg-stone-900 px-3 py-2 text-[11px] text-white shadow-lg group-hover:block">
                        <p className="font-semibold mb-1 capitalize">
                          {item.label}
                        </p>
                        <p className="text-stone-300">
                          Novos gerados:{" "}
                          <strong className="text-white">{item.generated}</strong>
                        </p>
                        <p className="text-emerald-300">
                          Ativos: <strong>{item.active}</strong>
                        </p>
                        <p className="text-amber-300">
                          Não assinados: <strong>{item.notSigned}</strong>
                        </p>
                        <p className="text-rose-300">
                          Declinados: <strong>{item.declined}</strong>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Rótulos dos meses no eixo X */}
              <div className="flex items-center gap-2 sm:gap-3 pt-2">
                {monthlySeries.map((item) => {
                  const isCurrentMonth = item.month === selectedMonth;
                  return (
                    <button
                      key={item.month}
                      type="button"
                      onClick={() => setSelectedMonth(item.month)}
                      className={cn(
                        "flex-1 text-center text-[11px] capitalize cursor-pointer rounded-md py-0.5 transition-colors",
                        isCurrentMonth
                          ? "font-bold text-primary bg-primary/10"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Visão por Cliente (Gráfico de Barras) */}
      {(isAdmin || byClient.length > 1) && byClient.length > 0 ? (
        <div className="rounded-3xl border bg-white/85 shadow-sm backdrop-blur overflow-hidden">
          <div className="flex flex-col gap-3 border-b px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Building2 className="size-4.5 text-primary" />
                <h2 className="text-sm font-semibold text-foreground">
                  Visão por Cliente
                </h2>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {chartMetric === "ALL"
                  ? "Comparativo completo por cliente • clique em um cliente para filtrar os cards acima"
                  : "Ranking ordenado do maior para o menor • clique em um cliente para filtrar"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {CHART_METRIC_OPTIONS.map((opt) => {
                const isActive = chartMetric === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setChartMetric(opt.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                      isActive
                        ? "bg-stone-900 text-white shadow-xs"
                        : "border bg-white text-muted-foreground hover:bg-stone-50 hover:text-foreground",
                    )}
                  >
                    {opt.id !== "ALL" ? (
                      <span
                        className={cn("size-2 rounded-full", opt.dotClass)}
                      />
                    ) : null}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="divide-y">
            {sortedClients.map((client) => {
              const isSelected = selectedClientId === client.id;
              const allBars = [
                {
                  label: "Ativos (Mês)",
                  value: client.activeMonth,
                  barClass: "bg-emerald-500",
                  dotClass: "bg-emerald-500",
                  textClass: "text-emerald-700",
                },
                {
                  label: "Consolidado",
                  value: client.activeConsolidated,
                  barClass: "bg-primary",
                  dotClass: "bg-primary",
                  textClass: "text-primary",
                },
                {
                  label: "Aprovados",
                  value: client.approvedNotSigned,
                  barClass: "bg-amber-500",
                  dotClass: "bg-amber-500",
                  textClass: "text-amber-700",
                },
                {
                  label: "Reprovados",
                  value: client.rejected,
                  barClass: "bg-rose-500",
                  dotClass: "bg-rose-500",
                  textClass: "text-rose-700",
                },
              ];

              const singleOption =
                chartMetric !== "ALL"
                  ? CHART_METRIC_OPTIONS.find((o) => o.id === chartMetric)!
                  : null;
              const singleValue =
                chartMetric !== "ALL" ? getMetricValue(client, chartMetric) : 0;

              return (
                <button
                  key={client.id}
                  type="button"
                  onClick={() =>
                    setSelectedClientId(isSelected ? "ALL" : client.id)
                  }
                  className={cn(
                    "w-full text-left px-5 py-4 transition-colors flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6 cursor-pointer",
                    isSelected
                      ? "bg-primary/5 ring-1 ring-inset ring-primary/25"
                      : "hover:bg-stone-50/80",
                  )}
                >
                  <div className="lg:w-64 shrink-0 flex items-center justify-between gap-2 lg:block">
                    <p
                      className="text-sm font-semibold text-foreground truncate"
                      title={client.name}
                    >
                      {client.name}
                    </p>
                    {isSelected ? (
                      <Badge
                        variant="secondary"
                        className="mt-1 rounded-full text-[10px] bg-primary/10 text-primary"
                      >
                        Filtrando cards
                      </Badge>
                    ) : null}
                  </div>

                  {chartMetric === "ALL" ? (
                    <div className="flex-1 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                      {allBars.map((bar) => {
                        const pct =
                          bar.value > 0
                            ? Math.max(3, (bar.value / maxBarValue) * 100)
                            : 0;
                        return (
                          <div key={bar.label} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="flex items-center gap-1.5 text-muted-foreground">
                                <span
                                  className={cn(
                                    "size-2 rounded-full",
                                    bar.dotClass,
                                  )}
                                />
                                {bar.label}
                              </span>
                              <span
                                className={cn(
                                  "font-semibold tabular-nums",
                                  bar.value > 0
                                    ? bar.textClass
                                    : "text-muted-foreground/60",
                                )}
                              >
                                {bar.value}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                              {bar.value > 0 ? (
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all duration-500",
                                    bar.barClass,
                                  )}
                                  style={{ width: `${pct}%` }}
                                />
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center gap-3">
                      <div className="flex-1 h-4 rounded-full bg-stone-100 overflow-hidden">
                        {singleValue > 0 ? (
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-500",
                              singleOption?.barClass,
                            )}
                            style={{
                              width: `${Math.max(3, (singleValue / maxBarValue) * 100)}%`,
                            }}
                          />
                        ) : null}
                      </div>
                      <span
                        className={cn(
                          "w-10 text-right text-sm font-bold tabular-nums",
                          singleValue > 0
                            ? singleOption?.textClass
                            : "text-muted-foreground/50",
                        )}
                      >
                        {singleValue}
                      </span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Modal de Detalhes dos Cards */}
      <Dialog
        open={Boolean(detailModal)}
        onOpenChange={(open) => {
          if (!open) setDetailModal(null);
        }}
      >
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span>{detailModal?.title}</span>
              {!isLoadingDetails && detailData ? (
                <Badge variant="secondary" className="rounded-full">
                  {detailData.items.length}
                </Badge>
              ) : null}
            </DialogTitle>
            <DialogDescription>
              {detailModal?.subtitle}
              {selectedClientSummary
                ? ` • Cliente: ${selectedClientSummary.name}`
                : " • Todos os clientes"}
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-auto rounded-2xl border">
            {isLoadingDetails ? (
              <div className="flex items-center justify-center py-12 text-sm text-muted-foreground gap-2">
                <Loader2 className="size-4 animate-spin" />
                Carregando detalhes...
              </div>
            ) : detailData && detailData.items.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="bg-stone-50/70">
                    <TableHead>Locatário</TableHead>
                    <TableHead>Cliente (Imobiliária)</TableHead>
                    <TableHead className="text-right">Pacote</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Data</TableHead>
                    <TableHead className="text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detailData.items.map((item) => (
                    <TableRow key={item.applicationId}>
                      <TableCell>
                        <div className="font-medium text-foreground">
                          {item.tenantName}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatDocument(item.document, item.documentType)}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {item.requesterName}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {formatCurrency(item.packageValue)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="rounded-full text-[11px]"
                        >
                          {item.signatureStatus &&
                          item.status === "CONTRACT_GENERATED"
                            ? (SIGNATURE_LABELS[item.signatureStatus] ??
                              item.signatureStatus)
                            : (STATUS_LABELS[item.status] ?? item.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(item.referenceDate)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          asChild
                          variant="ghost"
                          size="sm"
                          className="h-8 gap-1.5 text-xs"
                        >
                          <Link
                            to={`${basePath}/consultas/${item.applicationId}`}
                            onClick={() => setDetailModal(null)}
                          >
                            <Eye className="size-3.5" />
                            Ver
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Nenhum registro encontrado para este filtro.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
