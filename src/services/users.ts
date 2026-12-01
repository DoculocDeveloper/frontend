import { api } from "./api";

export type SystemUserRole =
  | "ADMIN"
  | "REAL_ESTATE"
  | "SELLER"
  | "ACCOUNT_EXECUTIVE";

export type SystemUserItem = {
  id: string;
  name: string;
  email: string;
  role: SystemUserRole;
  isActive: boolean;
  cpf: string | null;
  realEstateId: string | null;
  createdAt: string;
  updatedAt: string;
  realEstateProfile: {
    id: string;
    profileType: "COMPANY" | "AUTONOMOUS_BROKER";
    name: string;
    cnpj: string | null;
    documentType: "CPF" | "CNPJ" | null;
    document: string | null;
    phone: string;
    responsibleName: string;
    signatureEmail: string | null;
    zipCode: string | null;
    street: string | null;
    number: string | null;
    complement: string | null;
    neighborhood: string | null;
    city: string | null;
    state: string | null;
  } | null;
  realEstate: {
    id: string;
    name: string;
    email: string;
    realEstateProfile: {
      name: string;
    } | null;
  } | null;
  sellerRealEstateLinks: Array<{
    realEstate: {
      id: string;
      name: string;
      realEstateProfile: {
        name: string;
      } | null;
    };
  }>;
  wallet: {
    availableCredits: number;
    isVip: boolean;
  } | null;
  _count: {
    applications: number;
  };
};

export async function listUsers(params?: {
  search?: string;
  role?: SystemUserRole;
  status?: "ACTIVE" | "INACTIVE";
}) {
  const response = await api.get<{ users: SystemUserItem[] }>("/users", {
    params,
  });
  return response.data.users;
}

export async function updateUserStatus(userId: string, isActive: boolean) {
  const response = await api.patch<{
    user: Pick<SystemUserItem, "id" | "name" | "email" | "role" | "isActive">;
  }>(`/users/${userId}/status`, { isActive });
  return response.data.user;
}
