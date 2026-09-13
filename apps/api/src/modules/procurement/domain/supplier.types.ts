export interface SupplierProps {
  id: string;
  code: string;
  name: string;
  tradeName?: string | null;
  tin?: string | null;
  contactPerson?: string | null;
  phone: string;
  email?: string | null;
  address?: string | null;
  paymentTermsDays: number;
  creditLimit: string;
  currentPayableBalance: string;
  advanceBalance: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
