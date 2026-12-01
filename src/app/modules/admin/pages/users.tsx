import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  Eye,
  Loader2,
  Power,
  PowerOff,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
  EmptyState,
  MetricCard,
  PageHeader,
  PageShell,
} from "@/app/modules/_components/page-shell";
import { useAuth } from "@/hooks/use-auth";
import { formatDate, formatDocument, formatPhone, formatZipCode } from "@/lib/format";
import { getApiErrorMessage } from "@/services/api";
import {
  listUsers,
  updateUserStatus,
  type SystemUserItem,
  type SystemUserRole,
} from "@/services/users";

const roleLabels: Record<SystemUserRole, string> = {
  ADMIN: "Administrador",
  REAL_ESTATE: "Imobiliária",
  SELLER: "Vendedor",
  ACCOUNT_EXECUTIVE: "Executivo de Contas",
};

const roleBadgeClasses: Record<SystemUserRole, string> = {
  ADMIN: "border-indigo-200 bg-indigo-50 text-indigo-700",
  REAL_ESTATE: "border-sky-200 bg-sky-50 text-sky-700",
  SELLER: "border-amber-200 bg-amber-50 text-amber-700",
  ACCOUNT_EXECUTIVE: "border-purple-200 bg-purple-50 text-purple-700",
};

function DetailField({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="rounded-xl border bg-stone-50/70 p-3">
      <p className="text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-foreground wrap-break-word">
        {value ?? "-"}
      </p>
    </div>
  );
}

export function UsersPage() {
  const { session } = useAuth();
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<SystemUserRole | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");

  const [detailUser, setDetailUser] = useState<SystemUserItem | null>(null);
  const [toggleUser, setToggleUser] = useState<SystemUserItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users", debouncedSearch, roleFilter, statusFilter],
    queryFn: () =>
      listUsers({
        search: debouncedSearch || undefined,
        role: roleFilter !== "ALL" ? roleFilter : undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      updateUserStatus(userId, isActive),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success(
        updated.isActive
          ? `Usuário ${updated.name} reativado com sucesso.`
          : `Usuário ${updated.name} inativado com sucesso.`,
      );
      setToggleUser(null);
      if (detailUser?.id === updated.id) {
        setDetailUser({ ...detailUser, isActive: updated.isActive });
      }
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const totalActive = users.filter((u) => u.isActive).length;
  const totalInactive = users.filter((u) => !u.isActive).length;
  const totalAdmins = users.filter((u) => u.role === "ADMIN").length;

  const getLinkedRealEstates = (user: SystemUserItem) => {
    const names = new Set<string>();
    if (user.realEstate) {
      names.add(user.realEstate.realEstateProfile?.name || user.realEstate.name);
    }
    for (const link of user.sellerRealEstateLinks ?? []) {
      names.add(link.realEstate.realEstateProfile?.name || link.realEstate.name);
    }
    return Array.from(names);
  };

  const getUserDocument = (user: SystemUserItem) => {
    if (user.realEstateProfile) {
      const doc = user.realEstateProfile.document ?? user.realEstateProfile.cnpj;
      const docType =
        user.realEstateProfile.documentType ??
        (user.realEstateProfile.profileType === "AUTONOMOUS_BROKER" ? "CPF" : "CNPJ");
      return doc ? formatDocument(doc, docType) : null;
    }
    if (user.cpf) {
      return formatDocument(user.cpf, "CPF");
    }
    return null;
  };

  return (
    <PageShell>
      <Helmet title="Usuários | Admin Doculoc" />

      <PageHeader
        eyebrow="Gestão de Acessos"
        title="Usuários do sistema"
        description="Visualize todos os usuários cadastrados, seus perfis de acesso, dados vinculados e gerencie quem está ativo ou inativo."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total listado"
          value={users.length}
          description="Usuários no filtro atual"
          icon={<Users className="size-4.5" />}
        />
        <MetricCard
          label="Ativos"
          value={totalActive}
          description="Podem acessar a plataforma"
          icon={<UserCheck className="size-4.5 text-emerald-600" />}
        />
        <MetricCard
          label="Inativos"
          value={totalInactive}
          description="Acesso bloqueado"
          icon={<UserX className="size-4.5 text-rose-600" />}
        />
        <MetricCard
          label="Administradores"
          value={totalAdmins}
          description="Perfis com acesso total"
          icon={<ShieldCheck className="size-4.5 text-indigo-600" />}
        />
      </div>

      {/* Barra de Filtros */}
      <div className="rounded-3xl border bg-white/85 p-4 shadow-sm backdrop-blur">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-11 rounded-2xl bg-white pl-10"
              placeholder="Buscar por nome, e-mail ou CPF/CNPJ"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Select
              value={roleFilter}
              onValueChange={(val) => setRoleFilter(val as SystemUserRole | "ALL")}
            >
              <SelectTrigger className="h-11 w-full rounded-2xl bg-white sm:w-52">
                <SelectValue placeholder="Perfil" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os perfis</SelectItem>
                <SelectItem value="ADMIN">Administrador</SelectItem>
                <SelectItem value="REAL_ESTATE">Imobiliária</SelectItem>
                <SelectItem value="SELLER">Vendedor</SelectItem>
                <SelectItem value="ACCOUNT_EXECUTIVE">Executivo de Contas</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(val) =>
                setStatusFilter(val as "ALL" | "ACTIVE" | "INACTIVE")
              }
            >
              <SelectTrigger className="h-11 w-full rounded-2xl bg-white sm:w-44">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os status</SelectItem>
                <SelectItem value="ACTIVE">Somente ativos</SelectItem>
                <SelectItem value="INACTIVE">Somente inativos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-3xl border bg-white/70" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users className="size-7" />}
          title="Nenhum usuário encontrado"
          description="Ajuste os filtros de busca, perfil ou status para visualizar outros usuários."
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border bg-white/85 shadow-sm backdrop-blur">
          <Table>
            <TableHeader className="bg-stone-50/80">
              <TableRow>
                <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Usuário
                </TableHead>
                <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Perfil
                </TableHead>
                <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Documento / Vínculo
                </TableHead>
                <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Status
                </TableHead>
                <TableHead className="h-11 px-4 text-xs uppercase tracking-wider text-muted-foreground">
                  Criado em
                </TableHead>
                <TableHead className="h-11 px-4 text-right text-xs uppercase tracking-wider text-muted-foreground">
                  Ações
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => {
                const doc = getUserDocument(user);
                const linked = getLinkedRealEstates(user);
                const isSelf = session?.user.id === user.id;

                return (
                  <TableRow
                    key={user.id}
                    className={!user.isActive ? "bg-stone-50/70 opacity-75" : ""}
                  >
                    <TableCell className="px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-foreground">
                          {user.realEstateProfile?.name || user.name}
                        </p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={`rounded-full px-3 h-7 ${roleBadgeClasses[user.role]}`}
                      >
                        {roleLabels[user.role]}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                      {doc ? <div className="font-medium text-foreground">{doc}</div> : null}
                      {linked.length > 0 ? (
                        <div className="flex items-center gap-1 mt-0.5">
                          <Building2 className="size-3.5 shrink-0" />
                          <span className="truncate max-w-48">{linked.join(", ")}</span>
                        </div>
                      ) : !doc ? (
                        <span>-</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={
                          user.isActive
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 rounded-full px-3 h-7"
                            : "border-rose-200 bg-rose-50 text-rose-700 rounded-full px-3 h-7"
                        }
                      >
                        {user.isActive ? "Ativo" : "Inativo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                      {formatDate(user.createdAt)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-xl text-xs"
                          onClick={() => setDetailUser(user)}
                        >
                          <Eye className="size-3.5 mr-1" />
                          Dados
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isSelf}
                          title={
                            isSelf
                              ? "Você não pode inativar sua própria conta"
                              : user.isActive
                              ? "Inativar usuário"
                              : "Reativar usuário"
                          }
                          className={
                            user.isActive
                              ? "h-8 rounded-xl text-xs border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "h-8 rounded-xl text-xs border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }
                          onClick={() => setToggleUser(user)}
                        >
                          {user.isActive ? (
                            <>
                              <PowerOff className="size-3.5 mr-1" />
                              Inativar
                            </>
                          ) : (
                            <>
                              <Power className="size-3.5 mr-1" />
                              Reativar
                            </>
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Modal de Detalhes do Usuário */}
      <Dialog open={Boolean(detailUser)} onOpenChange={(o) => !o && setDetailUser(null)}>
        <DialogContent className="w-[95vw] max-w-2xl sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          {detailUser ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2 text-lg">
                  <span>{detailUser.realEstateProfile?.name || detailUser.name}</span>
                  <Badge
                    variant="outline"
                    className={`rounded-full px-3 ${roleBadgeClasses[detailUser.role]}`}
                  >
                    {roleLabels[detailUser.role]}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={
                      detailUser.isActive
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 rounded-full"
                        : "border-rose-200 bg-rose-50 text-rose-700 rounded-full"
                    }
                  >
                    {detailUser.isActive ? "Ativo" : "Inativo"}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  Dados cadastrais e informações de acesso deste usuário.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <DetailField label="Nome na conta" value={detailUser.name} />
                  <DetailField label="E-mail de login" value={detailUser.email} />
                  <DetailField label="Documento" value={getUserDocument(detailUser)} />
                  <DetailField label="Criado em" value={formatDate(detailUser.createdAt)} />
                  <DetailField
                    label="Consultas criadas"
                    value={detailUser._count.applications}
                  />
                  {detailUser.wallet ? (
                    <DetailField
                      label="Créditos / VIP"
                      value={
                        detailUser.wallet.isVip
                          ? "VIP (Ilimitado)"
                          : `${detailUser.wallet.availableCredits} crédito(s)`
                      }
                    />
                  ) : null}
                </div>

                {getLinkedRealEstates(detailUser).length > 0 ? (
                  <DetailField
                    label="Imobiliária(s) vinculada(s)"
                    value={getLinkedRealEstates(detailUser).join(", ")}
                  />
                ) : null}

                {detailUser.realEstateProfile ? (
                  <div className="space-y-3 border-t pt-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Perfil da Imobiliária / Corretor
                    </h4>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <DetailField
                        label="Tipo de Perfil"
                        value={
                          detailUser.realEstateProfile.profileType === "AUTONOMOUS_BROKER"
                            ? "Corretor Autônomo"
                            : "Empresa / Imobiliária"
                        }
                      />
                      <DetailField
                        label="Responsável"
                        value={detailUser.realEstateProfile.responsibleName}
                      />
                      <DetailField
                        label="Telefone"
                        value={formatPhone(detailUser.realEstateProfile.phone)}
                      />
                      <DetailField
                        label="E-mail p/ Assinatura"
                        value={detailUser.realEstateProfile.signatureEmail}
                      />
                      <DetailField
                        label="CEP"
                        value={formatZipCode(detailUser.realEstateProfile.zipCode)}
                      />
                      <DetailField
                        label="Cidade / UF"
                        value={
                          detailUser.realEstateProfile.city
                            ? `${detailUser.realEstateProfile.city}${
                                detailUser.realEstateProfile.state
                                  ? ` / ${detailUser.realEstateProfile.state}`
                                  : ""
                              }`
                            : "-"
                        }
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmação de Ativar/Inativar */}
      <Dialog open={Boolean(toggleUser)} onOpenChange={(o) => !o && setToggleUser(null)}>
        <DialogContent>
          {toggleUser ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  {toggleUser.isActive ? "Inativar usuário" : "Reativar usuário"}
                </DialogTitle>
                <DialogDescription>
                  {toggleUser.isActive ? (
                    <>
                      Tem certeza de que deseja inativar{" "}
                      <strong>{toggleUser.name}</strong> ({toggleUser.email})? Enquanto
                      estiver inativo, este usuário não conseguirá acessar a plataforma.
                    </>
                  ) : (
                    <>
                      Deseja reativar o acesso de <strong>{toggleUser.name}</strong> (
                      {toggleUser.email})?
                    </>
                  )}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  variant="outline"
                  onClick={() => setToggleUser(null)}
                  disabled={statusMutation.isPending}
                >
                  Cancelar
                </Button>
                <Button
                  variant={toggleUser.isActive ? "destructive" : "default"}
                  disabled={statusMutation.isPending}
                  onClick={() =>
                    statusMutation.mutate({
                      userId: toggleUser.id,
                      isActive: !toggleUser.isActive,
                    })
                  }
                >
                  {statusMutation.isPending ? (
                    <Loader2 className="size-4 animate-spin mr-1.5" />
                  ) : null}
                  {toggleUser.isActive ? "Confirmar inativação" : "Confirmar reativação"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
