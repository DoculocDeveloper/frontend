import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  FileCheck2,
  FileClock,
  FileSearch,
  FilterX,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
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
  EmptyState,
  MetricCard,
  PageHeader,
  PageShell,
} from "@/app/modules/_components/page-shell";
import { listRentalApplications } from "@/services/rental-applications";
import {
  downloadContract,
  downloadSignedContract,
  getContractsSummary,
} from "@/services/contracts";
import { getApiErrorMessage } from "@/services/api";
import type { RentalApplication } from "@/types/doculoc";
import { cn } from "@/lib/utils";
import { ApplicationsTable } from "../components/applications-table";

type ContractTab = "PENDING" | "SIGNED";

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

export function ContractsPage({ isAdmin = false }: { isAdmin?: boolean }) {
  const [activeTab, setActiveTab] = useState<ContractTab>("PENDING");
  const [documentInput, setDocumentInput] = useState("");
  const [debouncedDocument, setDebouncedDocument] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthValue);
  const [selectedClientId, setSelectedClientId] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const basePath = isAdmin ? "/admin" : "/real_estate";

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedDocument(documentInput);
      setPage(1);
    }, 350);

    return () => clearTimeout(handler);
  }, [documentInput]);

  function handleTabChange(tab: ContractTab) {
    setActiveTab(tab);
    setPage(1);
  }

  const activeRequesterId =
    selectedClientId !== "ALL" ? selectedClientId : undefined;

  // 0. Resumo de métricas de contratos (geral e por cliente)
  const { data: summaryData } = useQuery({
    queryKey: ["contracts-summary", selectedMonth, isAdmin],
    queryFn: () => getContractsSummary({ month: selectedMonth }),
  });

  const byClient = summaryData?.byClient ?? [];
  const selectedClientSummary = activeRequesterId
    ? byClient.find((c) => c.id === activeRequesterId)
    : undefined;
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

  // 1. Busca lista de contratos paginada para a aba ativa
  const { data: listData, isLoading } = useQuery({
    queryKey: [
      "contracts-tab-list",
      activeTab,
      debouncedDocument,
      activeRequesterId,
      page,
      perPage,
      isAdmin,
    ],
    queryFn: () =>
      listRentalApplications({
        contractView: activeTab,
        document: debouncedDocument,
        requesterId: activeRequesterId,
        page,
        perPage,
      }),
  });

  // 2. Contagem e status de Pendentes
  const { data: pendingCountData } = useQuery({
    queryKey: [
      "contracts-count-pending",
      debouncedDocument,
      activeRequesterId,
      isAdmin,
    ],
    queryFn: () =>
      listRentalApplications({
        contractView: "PENDING",
        document: debouncedDocument,
        requesterId: activeRequesterId,
        page: 1,
        perPage: 1,
      }),
  });

  // 3. Contagem e status de Assinados (100% assinados)
  const { data: signedCountData } = useQuery({
    queryKey: [
      "contracts-count-signed",
      debouncedDocument,
      activeRequesterId,
      isAdmin,
    ],
    queryFn: () =>
      listRentalApplications({
        contractView: "SIGNED",
        document: debouncedDocument,
        requesterId: activeRequesterId,
        page: 1,
        perPage: 1,
      }),
  });

  const pendingCount = pendingCountData?.meta?.total ?? 0;
  const signedCount = signedCountData?.meta?.total ?? 0;

  const applications = listData?.applications ?? [];
  const meta = listData?.meta;

  async function handleDownload(application: RentalApplication) {
    if (!application.contract?.id) return;

    try {
      await downloadContract(
        application.contract.id,
        application.contract.fileName ?? undefined,
      );
      toast.success("Download do contrato iniciado.");
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  async function handleDownloadSigned(application: RentalApplication) {
    if (!application.contract?.id) return;

    try {
      await downloadSignedContract(
        application.contract.id,
        `contrato-assinado-${application.document}.pdf`,
      );
      toast.success("Download do contrato assinado iniciado.");
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  function handlePerPageChange(newPerPage: number) {
    setPerPage(newPerPage);
    setPage(1);
  }

  function handlePageChange(newPage: number) {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const title =
    activeTab === "PENDING" ? "Contratos pendentes" : "Contratos assinados";
  const description =
    activeTab === "PENDING"
      ? "Contratos em andamento que ainda não foram 100% assinados ou aguardam geração do DOCX."
      : "Contratos com assinaturas 100% concluídas via Clicksign, disponíveis para download do PDF oficial.";

  return (
    <PageShell className="max-w-full">
      <Helmet title={`Contratos | Doculoc`} />

      <PageHeader
        eyebrow="CONTRATOS"
        title={title}
        description={description}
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

          {(isAdmin || byClient.length > 1) ? (
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Building2 className="size-3.5" />
                Cliente (Imobiliária)
              </label>
              <Select
                value={selectedClientId}
                onValueChange={(value) => {
                  setSelectedClientId(value);
                  setPage(1);
                }}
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
              setPage(1);
            }}
          >
            <FilterX className="size-3.5" />
            Limpar filtros
          </Button>
        ) : null}
      </div>

      {/* Cards de Indicadores */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Ativos no Mês"
          value={displayedTotals.activeMonth}
          description={`Assinados em ${formatMonthLabel(selectedMonth)}`}
          icon={<CheckCircle2 className="size-4.5 text-emerald-600" />}
        />
        <MetricCard
          label="Ativos Consolidado"
          value={displayedTotals.activeConsolidated}
          description="Total de contratos assinados"
          icon={<ShieldCheck className="size-4.5 text-primary" />}
        />
        <MetricCard
          label="Aprovados (Não Assinados)"
          value={displayedTotals.approvedNotSigned}
          description="Aguardando geração ou assinatura"
          icon={<FileClock className="size-4.5 text-amber-600" />}
        />
        <MetricCard
          label="Reprovados"
          value={displayedTotals.rejected}
          description="Análises reprovadas"
          icon={<XCircle className="size-4.5 text-rose-600" />}
        />
      </div>

      {/* Resumo por Cliente */}
      {(isAdmin || byClient.length > 1) && byClient.length > 0 ? (
        <div className="rounded-3xl border bg-white/85 shadow-sm backdrop-blur overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Building2 className="size-4.5 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">
                Resumo de Contratos por Cliente
              </h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Clique em um cliente para filtrar
            </span>
          </div>
          <div className="overflow-x-auto max-h-72">
            <Table>
              <TableHeader>
                <TableRow className="bg-stone-50/70">
                  <TableHead>Cliente</TableHead>
                  <TableHead className="text-right">Ativos (Mês)</TableHead>
                  <TableHead className="text-right">Ativos (Consolidado)</TableHead>
                  <TableHead className="text-right">Aprovados (Não Assinados)</TableHead>
                  <TableHead className="text-right">Reprovados</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byClient.map((client) => {
                  const isSelected = selectedClientId === client.id;
                  return (
                    <TableRow
                      key={client.id}
                      onClick={() => {
                        setSelectedClientId(isSelected ? "ALL" : client.id);
                        setPage(1);
                      }}
                      className={cn(
                        "cursor-pointer transition-colors",
                        isSelected
                          ? "bg-primary/5 font-medium"
                          : "hover:bg-stone-50/70",
                      )}
                    >
                      <TableCell className="font-medium text-foreground">
                        {client.name}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-emerald-700 font-semibold">
                        {client.activeMonth}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-semibold">
                        {client.activeConsolidated}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-amber-700 font-semibold">
                        {client.approvedNotSigned}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-rose-700 font-semibold">
                        {client.rejected}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : null}

      {/* Seletor de abas estilizado */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleTabChange("PENDING")}
          className={cn(
            "flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-xs",
            activeTab === "PENDING"
              ? "bg-primary text-white shadow-primary/20 shadow-md"
              : "border border-border bg-white/80 text-muted-foreground hover:bg-stone-50 hover:text-foreground",
          )}
        >
          <FileClock className="size-4" />
          <span>Pendentes</span>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-bold",
              activeTab === "PENDING"
                ? "bg-white/20 text-white"
                : "bg-stone-100 text-stone-700",
            )}
          >
            {pendingCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange("SIGNED")}
          className={cn(
            "flex items-center gap-2.5 rounded-2xl px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer shadow-xs",
            activeTab === "SIGNED"
              ? "bg-emerald-600 text-white shadow-emerald-600/20 shadow-md"
              : "border border-border bg-white/80 text-muted-foreground hover:bg-stone-50 hover:text-foreground",
          )}
        >
          <FileCheck2 className="size-4" />
          <span>Assinados</span>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-bold",
              activeTab === "SIGNED"
                ? "bg-white/20 text-white"
                : "bg-stone-100 text-stone-700",
            )}
          >
            {signedCount}
          </span>
        </button>
      </div>

      {/* Barra de busca e totalizador */}
      <div className="rounded-3xl border bg-white/80 p-4 shadow-sm backdrop-blur">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-11 rounded-2xl bg-white pl-10"
              placeholder="Buscar por CPF ou CNPJ"
              value={documentInput}
              onChange={(event) => setDocumentInput(event.target.value)}
            />
          </div>

          <div className="flex w-full items-center justify-center gap-2 rounded-full border bg-stone-50 px-3 py-2 text-sm text-muted-foreground sm:w-auto">
            <Download className="size-4" />
            {meta?.total ?? 0} registros
          </div>
        </div>
      </div>

      {/* Conteúdo da tabela ou estado vazio */}
      {isLoading ? (
        <div className="grid gap-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-3xl border bg-white/70" />
          ))}
        </div>
      ) : applications.length > 0 ? (
        <>
          <ApplicationsTable
            applications={applications}
            basePath={basePath}
            isAdmin={isAdmin}
            onDownloadContract={handleDownload}
            onDownloadSignedContract={handleDownloadSigned}
          />

          {meta && (
            <Pagination
              page={page}
              perPage={perPage}
              total={meta.total}
              lastPage={meta.lastPage}
              onPageChange={handlePageChange}
              onPerPageChange={handlePerPageChange}
            />
          )}
        </>
      ) : (
        <EmptyState
          icon={<FileSearch className="size-8 text-muted-foreground" />}
          title={
            activeTab === "PENDING"
              ? "Nenhum contrato pendente encontrado"
              : "Nenhum contrato assinado encontrado"
          }
          description={
            debouncedDocument
              ? "Nenhum contrato corresponde ao filtro informado. Tente buscar por outro termo."
              : activeTab === "PENDING"
                ? "Não há contratos aguardando assinatura no momento."
                : "Ainda não há contratos com o fluxo de assinatura 100% finalizado."
          }
        />
      )}
    </PageShell>
  );
}
