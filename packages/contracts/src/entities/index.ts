import {
  type SystemRole,
  type SalesChannel,
  type PaymentMethod,
  type StockMovementType,
} from "@occd/config";

/**
 * Branch Data Contract
 */
export interface BranchEntity {
  id: string;
  code: string;
  name: string;
  region: string;
  zone: string | null;
  address: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

/**
 * Product Catalog Data Contracts
 */
export interface ProductCategoryEntity {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface BrandEntity {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ProductEntity {
  id: string;
  categoryId: string;
  brandId: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface ProductVariantEntity {
  id: string;
  productId: string;
  sku: string;
  name: string;
  sizeVolume: string;
  packagingType: string;
  unitsPerCrate: number;
  unitPrice: string;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

/**
 * User & Driver Data Contracts
 */
export interface UserEntity {
  id: string;
  branchId: string | null;
  fullName: string;
  username: string;
  email: string | null;
  phone: string | null;
  role: SystemRole;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface DriverEntity {
  id: string;
  userId: string;
  branchId: string;
  assignedVehicleId: string | null;
  licenseNumber: string;
  licenseExpiry: Date | string | null;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface VehicleEntity {
  id: string;
  branchId: string;
  plateNumber: string;
  model: string | null;
  capacityCrates: number | null;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

/**
 * Customer Data Contract
 */
export interface CustomerEntity {
  id: string;
  branchId: string;
  name: string;
  businessName: string | null;
  phone: string;
  alternatePhone: string | null;
  address: string | null;
  creditLimit: string;
  currentCreditBalance: string;
  isActive: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

/**
 * Inventory Data Contracts
 */
export interface WarehouseBalanceEntity {
  id: string;
  branchId: string;
  variantId: string;
  quantityOnHand: number;
  quantityReserved: number;
  updatedAt: Date | string;
}

export interface VehicleBalanceEntity {
  id: string;
  vehicleId: string;
  variantId: string;
  quantityOnHand: number;
  updatedAt: Date | string;
}

export interface InventoryMovementEntity {
  id: string;
  movementType: StockMovementType;
  variantId: string;
  quantityDelta: number;
  sourceBranchId: string | null;
  sourceVehicleId: string | null;
  destinationBranchId: string | null;
  destinationVehicleId: string | null;
  performedByUserId: string | null;
  referenceType: string | null;
  referenceId: string | null;
  batchNumber: string | null;
  notes: string | null;
  createdAt: Date | string;
}

/**
 * Sales & Payment Data Contracts
 */
export interface SaleEntity {
  id: string;
  saleNumber: string;
  branchId: string;
  channel: SalesChannel;
  vehicleId: string | null;
  driverId: string | null;
  soldByUserId: string;
  customerId: string;
  totalAmount: string;
  discountAmount: string;
  netAmount: string;
  paidAmount: string;
  outstandingAmount: string;
  paymentStatus: string;
  notes: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface SaleItemEntity {
  id: string;
  saleId: string;
  variantId: string;
  quantity: number;
  unitPrice: string;
  subtotal: string;
  createdAt: Date | string;
}

export interface PaymentEntity {
  id: string;
  paymentNumber: string;
  saleId: string | null;
  customerId: string;
  branchId: string;
  receivedByUserId: string;
  amount: string;
  paymentMethod: PaymentMethod;
  transactionReference: string | null;
  notes: string | null;
  paymentDate: Date | string;
  createdAt: Date | string;
}
