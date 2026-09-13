import {
  type SalesChannel,
  type PaymentMethod,
} from "@occd/config";
import { type PaymentStatus } from "@occd/contracts";

export type { SalesChannel, PaymentMethod, PaymentStatus };

export interface CustomerProps {
  id: string;
  branchId: string;
  name: string;
  businessName?: string | null;
  phone: string;
  alternatePhone?: string | null;
  address?: string | null;
  creditLimit: string;
  currentCreditBalance: string;
  advanceBalance?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SaleItemProps {
  id: string;
  saleId: string;
  variantId: string;
  quantity: number;
  unitPrice: string;
  subtotal: string;
  createdAt?: Date;
}

export interface SaleProps {
  id: string;
  saleNumber: string;
  branchId: string;
  channel: SalesChannel;
  vehicleId?: string | null;
  driverId?: string | null;
  soldByUserId: string;
  customerId: string;
  totalAmount: string;
  discountAmount?: string;
  netAmount: string;
  paidAmount?: string;
  outstandingAmount: string;
  paymentStatus: PaymentStatus;
  notes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
  items?: SaleItemProps[];
}

export interface PaymentProps {
  id: string;
  paymentNumber: string;
  saleId?: string | null;
  customerId: string;
  branchId: string;
  receivedByUserId: string;
  amount: string;
  paymentMethod: PaymentMethod;
  transactionReference?: string | null;
  notes?: string | null;
  paymentDate?: Date;
  createdAt?: Date;
}
