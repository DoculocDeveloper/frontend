import { api } from "./api";

export type ContractPayoutStatus = "PENDING" | "PAID" | "EXEMPT";

export type PayoutInfo = {
  status: ContractPayoutStatus;
  amount: number | null;
  paidAt: string | null;
};

export type FinancialContractItem = {
  applicationId: string;
  contractId: string;
  document: string;
  documentType: "CPF" | "CNPJ";
  tenantName: string;
  requesterId: string;
  requesterName: string;
  rentValue: number;
  packageValue: number;
  adhesionFee: number;
  adminFee: number;
  signedAt: string;
  doculocPayout: PayoutInfo;
  partnerPayout: PayoutInfo;
};

export type TopRealEstateFinancialItem = {
  id: string;
  name: string;
  contractsCount: number;
  totalVolume: number;
  totalAdhesionFee: number;
  totalAdminFee: number;
};

export type FinancialSummaryResponse = {
  totals: {
    contractsCount: number;
    totalContractVolume: number;
    averageTicket: number;
    totalAdhesionFee: number;
    totalAdminFee: number;
    totalDoculocPaid: number;
    totalPartnerPaid: number;
  };
  topRealEstates: TopRealEstateFinancialItem[];
  items: FinancialContractItem[];
};

export async function getFinancialSummary(params?: {
  startDate?: string;
  endDate?: string;
  requesterId?: string;
}) {
  const response = await api.get<FinancialSummaryResponse>("/financial/summary", {
    params,
  });
  return response.data;
}

export async function registerContractPayout(
  contractId: string,
  body: {
    target: "DOCULOC" | "PARTNER";
    isExempt: boolean;
    amount?: number;
  },
) {
  const response = await api.patch(`/financial/contracts/${contractId}/payout`, body);
  return response.data;
}
