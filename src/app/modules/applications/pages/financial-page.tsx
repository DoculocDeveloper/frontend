import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CheckCircle2,
  DollarSign,
  Eye,
  FileCheck2,
  FilterX,
  Loader2,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { formatCurrency, formatDate, formatDocument } from "@/lib/format";
import { getApiErrorMessage } from "@/services/api";
import { listRealEstates } from "@/services/real-estates";
import {
  getFinancialSummary,
  registerContractPayout,
  type FinancialContractItem,
  type PayoutInfo,
} from "@/services/financial";

type DatePreset = "thisMonth" | "last30" | "thisYear" | "all" | "custom";

type PayoutModalState = {
  item: FinancialContractItem;
  target: "DOCULOC" | "PARTNER";
} | null;

function PayoutCell({
  payout,
  isAdmin,
  actionLabel,
  onPayClick,
}: {
  payout: PayoutInfo;
  isAdmin: boolean;
  actionLabel: string;
  onPayClick: () => void;
}) {
  if (payout.status === "PAID") {
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-1.5">
          <Badge
            variant="outline"
            className="border-emerald-200 bg-emerald-50 text-emerald-700 rounded-full text-[11px] font-semibold"
          >
            Repasse realizado
          </Badge>
          {isAdmin ? (
            <button
              type="button"
              onClick={onPayClick}
              className="text-[11px] text-muted-foreground underline hover:text-foreground"
            >
              Editar
            </button>
          ) : null}
        </div>
        <p className="text-xs font-semibold text-foreground">
          {formatCurrency(payout.amount ?? 0)}
        </p>
        {payout.paidAt ? (
          <p className="text-[11px] text-muted-foreground">
            {formatDate(payout.paidAt)}
          </p>
        ) : null}
      </div>
    );
  }

  if (payout.status === "EXEMPT") {
    return (
      <div className="space-y-1">
        <div className="flex items-center gap-1.5">
          <Badge
            variant="outline"
            className="border-stone-300 bg-stone-100 text-stone-700 rounded-full text-[11px] font-semibold"
          >
            Isento
          </Badge>
          {isAdmin ? (
            <button
              type="button"
              onClick={onPayClick}
              className="text-[11px] text-muted-foreground underline hover:text-foreground"
            >
              Editar
            </button>
          ) : null}
        </div>
        {payout.paidAt ? (
          <p className="text-[11px] text-muted-foreground">
            {formatDate(payout.paidAt)}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge
        variant="outline"
        className="border-amber-200 bg-amber-50 text-amber-700 rounded-full text-[11px]"
      >
        Pendente
      </Badge>
      {isAdmin ? (
        <Button
          size="sm"
          variant="outline"
          className="h-7 rounded-lg px-2.5 text-xs font-medium border-primary/30 text-primary hover:bg-primary/5"
          onClick={onPayClick}
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}

export function FinancialPage({ isAdmin = false }: { isAdmin?: boolean }) {
  const queryClient = useQueryClient();
  const basePath = isAdmin ? "/admin" : "/real_estate";

  const [datePreset, setDatePreset] = useState<DatePreset>("thisMonth");
  const [selectedRealEstateId, setSelectedRealEstateId] = useState<string>("ALL");
  const [doculocFilter, setDoculocFilter] = useState<"ALL" | "PAID" | "PENDING" | "EXEMPT">("ALL");
  const [partnerFilter, setPartnerFilter] = useState<"ALL" | "PAID" | "PENDING" | "EXEMPT">("ALL");

  const [startDate, setStartDate] = useState<string>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1)
      .toISOString()
      .split("T")[0];
  });
  const [endDate, setEndDate] = useState<string>(() => {
    return new Date().toISOString().split("T")[0];
  });

  const [payoutModal, setPayoutModal] = useState<PayoutModalState>(null);
  const [payoutAmount, setPayoutAmount] = useState<string>("");
  const [isExempt, setIsExempt] = useState<boolean>(false);

  const { data: realEstatesData } = useQuery({
    queryKey: ["real-estates-list-financial"],
    queryFn: () => listRealEstates(),
    enabled: isAdmin,
  });
  const realEstates = (realEstatesData ?? []).filter(
    (re) => (re.applicationsCount ?? 0) > 0,
  );

  const queryParams = {
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    requesterId:
      isAdmin && selectedRealEstateId !== "ALL"
        ? selectedRealEstateId
        : undefined,
  };

  const { data, isLoading } = useQuery({
    queryKey: ["financial-summary", isAdmin, queryParams],
    queryFn: () => getFinancialSummary(queryParams),
  });

  const payoutMutation = useMutation({
    mutationFn: () => {
      if (!payoutModal) throw new Error("Modal inválido");
      const parsedAmount = Number(payoutAmount.replace(",", "."));
      return registerContractPayout(payoutModal.item.contractId, {
        target: payoutModal.target,
        isExempt,
        amount: isExempt ? 0 : parsedAmount,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["financial-summary"] });
      toast.success(
        isExempt
          ? "Repasse marcado como isento."
          : "Repasse registrado com sucesso!",
      );
      setPayoutModal(null);
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const handlePreset = (preset: DatePreset) => {
    setDatePreset(preset);
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    if (preset === "all") {
      setStartDate("");
      setEndDate("");
      return;
    }
    if (preset === "thisMonth") {
      setStartDate(
        new Date(today.getFullYear(), today.getMonth(), 1)
          .toISOString()
          .split("T")[0],
      );
      setEndDate(todayStr);
      return;
    }
    if (preset === "last30") {
      const d = new Date();
      d.setDate(d.getDate() - 30);
      setStartDate(d.toISOString().split("T")[0]);
      setEndDate(todayStr);
      return;
    }
    if (preset === "thisYear") {
      setStartDate(new Date(today.getFullYear(), 0, 1).toISOString().split("T")[0]);
      setEndDate(todayStr);
    }
  };

  const openPayModal = (
    item: FinancialContractItem,
    target: "DOCULOC" | "PARTNER",
  ) => {
    const existing =
      target === "DOCULOC" ? item.doculocPayout : item.partnerPayout;

    if (existing.status === "EXEMPT") {
      setIsExempt(true);
      setPayoutAmount("0");
    } else if (existing.status === "PAID" && existing.amount !== null) {
      setIsExempt(false);
      setPayoutAmount(String(existing.amount));
    } else {
      const defaultFee = item.adhesionFee ?? 0;
      setIsExempt(defaultFee <= 0);
      setPayoutAmount(defaultFee > 0 ? String(defaultFee) : "0");
    }

    setPayoutModal({ item, target });
  };

  const totals = data?.totals ?? {
    contractsCount: 0,
    totalContractVolume: 0,
    averageTicket: 0,
    totalAdhesionFee: 0,
    totalAdminFee: 0,
    totalDoculocPaid: 0,
    totalPartnerPaid: 0,
  };
  const items = data?.items ?? [];
  const filteredItems = items.filter((item) => {
    if (doculocFilter !== "ALL" && item.doculocPayout.status !== doculocFilter) {
      return false;
    }
    if (partnerFilter !== "ALL" && item.partnerPayout.status !== partnerFilter) {
      return false;
    }
    return true;
  });
  const topRealEstates = data?.topRealEstates ?? [];

  return (
    <PageShell className="max-w-full">
      <Helmet
        title={
          isAdmin
            ? "Financeiro | Admin Doculoc"
            : "Painel Financeiro | Doculoc"
        }
      />

      <PageHeader
        eyebrow={isAdmin ? "Operação Financeira" : "Painel Financeiro do Parceiro"}
        title={isAdmin ? "Financeiro e Repasses" : "Painel Financeiro"}
        description={
          isAdmin
            ? "Acompanhe contratos assinados, taxas de adesão, taxas administrativas e registre os repasses da Doculoc e do Parceiro."
            : "Acompanhe taxas de adesão, taxas administrativas mensais, ticket médio, volume fechado e o status dos repasses."
        }
      />

      {/* Filtros */}
      <div className="flex flex-col gap-4 rounded-2xl border bg-white/90 p-4 shadow-sm backdrop-blur sm:rounded-3xl sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "thisMonth", label: "Este mês" },
              { id: "last30", label: "Últimos 30 dias" },
              { id: "thisYear", label: "Este ano" },
              { id: "all", label: "Todo o histórico" },
            ].map((p) => (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant={datePreset === p.id ? "default" : "outline"}
                className="h-8 rounded-full text-xs"
                onClick={() => handlePreset(p.id as DatePreset)}
              >
                {p.label}
              </Button>
            ))}
          </div>

          {(datePreset !== "thisMonth" ||
            selectedRealEstateId !== "ALL" ||
            doculocFilter !== "ALL" ||
            partnerFilter !== "ALL") && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-xs text-muted-foreground"
              onClick={() => {
                setSelectedRealEstateId("ALL");
                setDoculocFilter("ALL");
                setPartnerFilter("ALL");
                handlePreset("thisMonth");
              }}
            >
              <FilterX className="size-3.5" />
              Limpar filtros
            </Button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {isAdmin ? (
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Imobiliária
              </label>
              <Select
                value={selectedRealEstateId}
                onValueChange={setSelectedRealEstateId}
              >
                <SelectTrigger className="h-10 bg-white">
                  <SelectValue placeholder="Todas as imobiliárias" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas as imobiliárias</SelectItem>
                  {realEstates.map((re) => (
                    <SelectItem key={re.id} value={re.id}>
                      {re.realEstateProfile?.name || re.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Data Inicial
            </label>
            <Input
              type="date"
              className="h-10 bg-white"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDatePreset("custom");
              }}
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Data Final
            </label>
            <Input
              type="date"
              className="h-10 bg-white"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDatePreset("custom");
              }}
            />
          </div>

          {isAdmin ? (
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Repasse Doculoc
              </label>
              <Select
                value={doculocFilter}
                onValueChange={(v) =>
                  setDoculocFilter(v as "ALL" | "PAID" | "PENDING" | "EXEMPT")
                }
              >
                <SelectTrigger className="h-10 bg-white">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todos</SelectItem>
                  <SelectItem value="PAID">Recebido</SelectItem>
                  <SelectItem value="PENDING">Não recebido (Pendente)</SelectItem>
                  <SelectItem value="EXEMPT">Isento</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {isAdmin ? "Repasse Parceiro" : "Status do Repasse"}
            </label>
            <Select
              value={partnerFilter}
              onValueChange={(v) =>
                setPartnerFilter(v as "ALL" | "PAID" | "PENDING" | "EXEMPT")
              }
            >
              <SelectTrigger className="h-10 bg-white">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos</SelectItem>
                <SelectItem value="PAID">
                  {isAdmin ? "Pago" : "Recebido"}
                </SelectItem>
                <SelectItem value="PENDING">
                  {isAdmin ? "Não pago (Pendente)" : "Não recebido (Pendente)"}
                </SelectItem>
                <SelectItem value="EXEMPT">Isento</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Cards de Métricas */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Taxa de Adesão (Período)"
          value={formatCurrency(totals.totalAdhesionFee)}
          description={`${totals.contractsCount} contrato(s) assinado(s)`}
          icon={<DollarSign className="size-4.5 text-emerald-600" />}
        />
        <MetricCard
          label="Taxa Administrativa (10%)"
          value={formatCurrency(totals.totalAdminFee)}
          description="Total mensal sobre contratos"
          icon={<Wallet className="size-4.5 text-blue-600" />}
        />
        <MetricCard
          label="Volume de Contratos"
          value={formatCurrency(totals.totalContractVolume)}
          description={`${totals.contractsCount} contrato(s) fechado(s)`}
          icon={<FileCheck2 className="size-4.5 text-primary" />}
        />
        <MetricCard
          label="Ticket Médio"
          value={formatCurrency(totals.averageTicket)}
          description="Média por contrato assinado"
          icon={<TrendingUp className="size-4.5 text-indigo-600" />}
        />
      </div>

      {/* Ranking: Qual imobiliária fecha mais (exibido para Admin) */}
      {isAdmin && topRealEstates.length > 0 ? (
        <div className="rounded-3xl border bg-white/85 p-5 shadow-sm backdrop-blur space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="size-5 text-amber-600" />
              <h2 className="text-base font-semibold text-foreground">
                Imobiliárias com mais contratos fechados no período
              </h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Ordenado por quantidade assinada e volume
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topRealEstates.slice(0, 6).map((re, idx) => (
              <div
                key={re.id}
                className="flex items-center justify-between gap-3 rounded-2xl border bg-stone-50/70 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex size-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                      idx === 0
                        ? "bg-amber-100 text-amber-700"
                        : "bg-stone-200/80 text-stone-700"
                    }`}
                  >
                    #{idx + 1}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {re.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {re.contractsCount}{" "}
                      {re.contractsCount === 1 ? "contrato" : "contratos"} •{" "}
                      {formatCurrency(re.totalVolume)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Tabela de Detalhamento de Pagamentos e Repasses */}
      {isLoading ? (
        <div className="grid gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-3xl border bg-white/70" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="size-7" />}
          title="Nenhum contrato encontrado"
          description="Ajuste os filtros de data ou status de repasse para visualizar os contratos."
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border bg-white/85 shadow-sm backdrop-blur">
          <div className="border-b bg-stone-50/70 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Detalhamento Financeiro — Contratos Assinados
              </h2>
              <p className="text-xs text-muted-foreground">
                Valores de adesão, taxa administrativa e status dos repasses Doculoc e Parceiro.
              </p>
            </div>
            <Badge variant="outline" className="font-semibold">
              {filteredItems.length} {filteredItems.length === 1 ? "contrato" : "contratos"}
            </Badge>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-stone-50/80">
                <TableRow>
                  <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                    Locatário
                  </TableHead>
                  {isAdmin ? (
                    <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                      Imobiliária
                    </TableHead>
                  ) : null}
                  <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                    Pacote / Aluguel
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                    Taxa Adesão
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                    Taxa Adm. (10%)
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                    Repasse Doculoc
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                    Repasse Parceiro
                  </TableHead>
                  <TableHead className="h-11 px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                    Ações
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((item) => (
                  <TableRow key={item.contractId}>
                    <TableCell className="px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-foreground">
                          {item.tenantName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDocument(item.document, item.documentType)}
                        </p>
                      </div>
                    </TableCell>
                    {isAdmin ? (
                      <TableCell className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-xs text-foreground">
                          <Building2 className="size-3.5 text-muted-foreground shrink-0" />
                          <span className="truncate max-w-44">{item.requesterName}</span>
                        </div>
                      </TableCell>
                    ) : null}
                    <TableCell className="px-4 py-3 whitespace-nowrap">
                      <p className="font-medium text-sm text-foreground">
                        {formatCurrency(item.packageValue)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Aluguel: {formatCurrency(item.rentValue)}
                      </p>
                    </TableCell>
                    <TableCell className="px-4 py-3 whitespace-nowrap font-semibold text-sm text-foreground">
                      {formatCurrency(item.adhesionFee)}
                    </TableCell>
                    <TableCell className="px-4 py-3 whitespace-nowrap font-medium text-sm text-blue-700">
                      {formatCurrency(item.adminFee)}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <PayoutCell
                        payout={item.doculocPayout}
                        isAdmin={isAdmin}
                        actionLabel="Receber"
                        onPayClick={() => openPayModal(item, "DOCULOC")}
                      />
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <PayoutCell
                        payout={item.partnerPayout}
                        isAdmin={isAdmin}
                        actionLabel="Pagar"
                        onPayClick={() => openPayModal(item, "PARTNER")}
                      />
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right whitespace-nowrap">
                      <Button asChild size="sm" variant="outline" className="h-8 rounded-xl text-xs">
                        <Link to={`${basePath}/consultas/${item.applicationId}`}>
                          <Eye className="size-3.5 mr-1" />
                          Ver
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Modal de Pagamento / Repasse (Admin) */}
      <Dialog
        open={Boolean(payoutModal)}
        onOpenChange={(open) => !open && setPayoutModal(null)}
      >
        <DialogContent>
          {payoutModal ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <CheckCircle2 className="size-5 text-primary" />
                  {payoutModal.target === "DOCULOC"
                    ? "Informar Repasse Doculoc"
                    : "Informar Repasse Parceiro"}
                </DialogTitle>
                <DialogDescription>
                  Contrato de <strong>{payoutModal.item.tenantName}</strong> (
                  {payoutModal.item.requesterName}). Taxa de adesão informada no contrato:{" "}
                  <strong>{formatCurrency(payoutModal.item.adhesionFee)}</strong>.
                </DialogDescription>
              </DialogHeader>

              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  payoutMutation.mutate();
                }}
              >
                <div className="flex items-center space-x-2 rounded-xl border bg-stone-50/70 p-3">
                  <Checkbox
                    id="payout-exempt"
                    checked={isExempt}
                    onCheckedChange={(checked) => {
                      const exempt = Boolean(checked);
                      setIsExempt(exempt);
                      if (exempt) {
                        setPayoutAmount("0");
                      } else if (payoutModal.item.adhesionFee > 0) {
                        setPayoutAmount(String(payoutModal.item.adhesionFee));
                      }
                    }}
                  />
                  <Label
                    htmlFor="payout-exempt"
                    className="text-sm font-medium cursor-pointer"
                  >
                    Isento de taxa de adesão (sem repasse)
                  </Label>
                </div>

                {!isExempt ? (
                  <div className="space-y-2">
                    <Label htmlFor="payout-amount">Valor do repasse (R$)</Label>
                    <Input
                      id="payout-amount"
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={payoutAmount}
                      onChange={(e) => setPayoutAmount(e.target.value)}
                      disabled={payoutMutation.isPending}
                    />
                  </div>
                ) : null}

                <DialogFooter className="gap-2 sm:gap-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPayoutModal(null)}
                    disabled={payoutMutation.isPending}
                  >
                    Cancelar
                  </Button>
                  <Button type="submit" disabled={payoutMutation.isPending}>
                  {payoutMutation.isPending ? (
                      <Loader2 className="size-4 animate-spin mr-1.5" />
                    ) : null}
                    {isExempt
                      ? "Confirmar como Isento"
                      : payoutModal.target === "DOCULOC"
                      ? "Confirmar recebimento"
                      : "Confirmar pagamento"}
                  </Button>
                </DialogFooter>
              </form>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
