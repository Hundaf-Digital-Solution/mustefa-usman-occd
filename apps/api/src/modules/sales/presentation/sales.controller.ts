import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import {
  CreateCustomerInputSchema,
  UpdateCustomerInputSchema,
  ListCustomersQuerySchema,
  CreateRouteSaleInputSchema,
  CreateCounterSaleInputSchema,
  ListSalesQuerySchema,
  CreatePaymentInputSchema,
  ListPaymentsQuerySchema,
  CustomerDto,
  SaleDto,
  PaymentDto,
  ApiResponse,
  PaginatedResponse,
} from "@occd/contracts";
import { SYSTEM_ROLES } from "@occd/config";
import {
  CreateCustomerUseCase,
  UpdateCustomerUseCase,
  GetCustomerUseCase,
  ListCustomersUseCase,
  ProcessRouteSaleUseCase,
  ProcessCounterSaleUseCase,
  RecordPaymentUseCase,
  GetSaleUseCase,
  ListSalesUseCase,
  ListPaymentsUseCase,
} from "../application/use-cases/index.js";
import {
  AuthorizationError,
  ValidationError,
} from "../../../shared/errors/app-error.js";

export class SalesController {
  constructor(
    private readonly createCustomerUseCase: CreateCustomerUseCase,
    private readonly updateCustomerUseCase: UpdateCustomerUseCase,
    private readonly getCustomerUseCase: GetCustomerUseCase,
    private readonly listCustomersUseCase: ListCustomersUseCase,
    private readonly processRouteSaleUseCase: ProcessRouteSaleUseCase,
    private readonly processCounterSaleUseCase: ProcessCounterSaleUseCase,
    private readonly recordPaymentUseCase: RecordPaymentUseCase,
    private readonly getSaleUseCase: GetSaleUseCase,
    private readonly listSalesUseCase: ListSalesUseCase,
    private readonly listPaymentsUseCase: ListPaymentsUseCase,
  ) {}

  private getUserInfo(req: AppRequest) {
    const resolved = req.user?.resolved;
    const fallback = req.user as
      { role?: string; branchId?: string | null } | undefined;
    return {
      id: resolved?.id || req.user?.userId || "",
      role: resolved?.role || fallback?.role,
      branchId: resolved?.branchId || fallback?.branchId,
    };
  }

  private getParamId(req: AppRequest, name: string = "id"): string {
    const raw = req.params[name];
    const val = Array.isArray(raw) ? raw[0] : raw;
    if (!val) throw new ValidationError(`${name} parameter is required.`);
    return val;
  }

  // ==========================================
  // Customer Handlers
  // ==========================================

  createCustomer = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateCustomerInputSchema.parse(req.body);
      const user = this.getUserInfo(req);

      // Branch isolation
      if (user.role !== SYSTEM_ROLES.SUPER_ADMIN) {
        if (!user.branchId || input.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot create customer in a different branch.",
          );
        }
      }

      const customer = await this.createCustomerUseCase.execute(input);
      const response: ApiResponse<CustomerDto> = {
        success: true,
        data: customer,
        message: "Customer created successfully.",
      };
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };

  updateCustomer = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const customerId = this.getParamId(req, "id");
      const input = UpdateCustomerInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      const isSuperAdmin = user.role === SYSTEM_ROLES.SUPER_ADMIN;

      const customer = await this.updateCustomerUseCase.execute(
        customerId,
        input,
        user.branchId ?? undefined,
        isSuperAdmin,
      );

      const response: ApiResponse<CustomerDto> = {
        success: true,
        data: customer,
        message: "Customer updated successfully.",
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  getCustomerById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const customerId = this.getParamId(req, "id");
      const user = this.getUserInfo(req);
      const customer = await this.getCustomerUseCase.execute(customerId);

      if (user.role !== SYSTEM_ROLES.SUPER_ADMIN) {
        if (!user.branchId || customer.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot access customer belonging to another branch.",
          );
        }
      }

      const response: ApiResponse<CustomerDto> = {
        success: true,
        data: customer,
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  listCustomers = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = ListCustomersQuerySchema.parse(req.query);
      const user = this.getUserInfo(req);

      // Branch isolation for non-superadmin
      if (user.role !== SYSTEM_ROLES.SUPER_ADMIN && user.branchId) {
        query.branchId = user.branchId;
      }

      const result = await this.listCustomersUseCase.execute(query);
      const response: ApiResponse<PaginatedResponse<CustomerDto>> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  // ==========================================
  // Sales Handlers
  // ==========================================

  processRouteSale = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateRouteSaleInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      const soldByUserId = user.id;

      // Extract Idempotency-Key from header if present
      const headerIdempotencyKey = req.headers?.["idempotency-key"];
      if (typeof headerIdempotencyKey === "string" && !input.idempotencyKey) {
        input.idempotencyKey = headerIdempotencyKey.trim();
      }

      const sale = await this.processRouteSaleUseCase.execute(
        input,
        soldByUserId,
        user.role,
        user.branchId ?? undefined,
      );
      const response: ApiResponse<SaleDto> = {
        success: true,
        data: sale,
        message: `Route sale '${sale.saleNumber}' completed successfully.`,
      };
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };

  processCounterSale = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateCounterSaleInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      const soldByUserId = user.id;
      const defaultBranchId = user.branchId ?? undefined;

      // Branch isolation
      if (user.role !== SYSTEM_ROLES.SUPER_ADMIN && user.branchId) {
        if (input.branchId && input.branchId !== user.branchId) {
          throw new AuthorizationError(
            "Cannot record counter sale for a different branch.",
          );
        }
      }

      // Extract Idempotency-Key from header if present
      const headerIdempotencyKey = req.headers?.["idempotency-key"];
      if (typeof headerIdempotencyKey === "string" && !input.idempotencyKey) {
        input.idempotencyKey = headerIdempotencyKey.trim();
      }

      const sale = await this.processCounterSaleUseCase.execute(
        input,
        soldByUserId,
        defaultBranchId,
        user.role,
      );

      const response: ApiResponse<SaleDto> = {
        success: true,
        data: sale,
        message: `Counter sale '${sale.saleNumber}' completed successfully.`,
      };
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };

  getSaleById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const saleId = this.getParamId(req, "id");
      const sale = await this.getSaleUseCase.execute(saleId);
      const response: ApiResponse<SaleDto> = {
        success: true,
        data: sale,
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  listSales = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = ListSalesQuerySchema.parse(req.query);
      const user = this.getUserInfo(req);

      // Branch isolation
      if (user.role !== SYSTEM_ROLES.SUPER_ADMIN && user.branchId) {
        query.branchId = user.branchId;
      }

      const result = await this.listSalesUseCase.execute(query);
      const response: ApiResponse<PaginatedResponse<SaleDto>> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /sales/export — Excel-compatible CSV export of the filtered sales
   * ledger (proposal: "Excel and PDF export for all reports"). Paginates
   * internally since the list use-case caps page size at 100.
   */
  exportSales = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = ListSalesQuerySchema.parse(req.query);
      const user = this.getUserInfo(req);

      if (user.role !== SYSTEM_ROLES.SUPER_ADMIN && user.branchId) {
        query.branchId = user.branchId;
      }

      const items: SaleDto[] = [];
      const MAX_EXPORT_PAGES = 50; // up to 5,000 rows
      for (let page = 1; page <= MAX_EXPORT_PAGES; page++) {
        const result = await this.listSalesUseCase.execute({
          ...query,
          page,
          limit: 100,
        });
        items.push(...result.items);
        if (page >= result.totalPages) break;
      }

      const escapeCsv = (value: unknown): string => {
        const s = value === null || value === undefined ? "" : String(value);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };

      const header = [
        "Sale Number",
        "Date",
        "Branch",
        "Channel",
        "Customer",
        "Customer Phone",
        "Vehicle",
        "Driver",
        "Sold By",
        "Total Amount",
        "Discount",
        "Net Amount",
        "Paid Amount",
        "Outstanding Amount",
        "Payment Status",
        "Notes",
      ];

      const rows = items.map((s) => [
        s.saleNumber,
        s.createdAt instanceof Date
          ? s.createdAt.toISOString()
          : String(s.createdAt),
        s.branchName ?? s.branchCode ?? s.branchId,
        s.channel,
        s.customerName ?? s.customerBusinessName ?? s.customerId,
        s.customerPhone ?? "",
        s.vehiclePlateNumber ?? s.vehicleCode ?? "",
        s.driverName ?? "",
        s.soldByUserName ?? "",
        s.totalAmount,
        s.discountAmount,
        s.netAmount,
        s.paidAmount,
        s.outstandingAmount,
        s.paymentStatus,
        s.notes ?? "",
      ]);

      const csv = [header, ...rows]
        .map((r) => r.map(escapeCsv).join(","))
        .join("\n");
      const stamp = new Date().toISOString().slice(0, 10);

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="sales-export-${stamp}.csv"`,
      );
      res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  };

  // ==========================================
  // Payment Handlers
  // ==========================================

  recordPayment = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreatePaymentInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      const receivedByUserId = user.id;
      const defaultBranchId = user.branchId ?? undefined;
      const isSuperAdmin = user.role === SYSTEM_ROLES.SUPER_ADMIN;

      // Extract Idempotency-Key from header if present
      const headerIdempotencyKey = req.headers?.["idempotency-key"];
      if (typeof headerIdempotencyKey === "string" && !input.idempotencyKey) {
        input.idempotencyKey = headerIdempotencyKey.trim();
      }

      const payment = await this.recordPaymentUseCase.execute(
        input,
        receivedByUserId,
        defaultBranchId,
        user.branchId ?? undefined,
        isSuperAdmin,
      );

      const response: ApiResponse<PaymentDto> = {
        success: true,
        data: payment,
        message: `Payment receipt '${payment.paymentNumber}' issued successfully.`,
      };
      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  };

  listPayments = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = ListPaymentsQuerySchema.parse(req.query);
      const user = this.getUserInfo(req);

      // Branch isolation
      if (user.role !== SYSTEM_ROLES.SUPER_ADMIN && user.branchId) {
        query.branchId = user.branchId;
      }

      const result = await this.listPaymentsUseCase.execute(query);
      const response: ApiResponse<PaginatedResponse<PaymentDto>> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /payments/export — Excel-compatible CSV export of the filtered
   * payment collection ledger.
   */
  exportPayments = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = ListPaymentsQuerySchema.parse(req.query);
      const user = this.getUserInfo(req);

      if (user.role !== SYSTEM_ROLES.SUPER_ADMIN && user.branchId) {
        query.branchId = user.branchId;
      }

      const items: PaymentDto[] = [];
      const MAX_EXPORT_PAGES = 50;
      for (let page = 1; page <= MAX_EXPORT_PAGES; page++) {
        const result = await this.listPaymentsUseCase.execute({
          ...query,
          page,
          limit: 100,
        });
        items.push(...result.items);
        if (page >= result.totalPages) break;
      }

      const escapeCsv = (value: unknown): string => {
        const s = value === null || value === undefined ? "" : String(value);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };

      const header = [
        "Payment Number",
        "Date",
        "Branch",
        "Customer",
        "Sale Number",
        "Amount",
        "Payment Method",
        "Transaction Reference",
        "Received By",
        "Notes",
      ];

      const rows = items.map((p) => [
        p.paymentNumber,
        p.paymentDate instanceof Date
          ? p.paymentDate.toISOString()
          : String(p.paymentDate),
        p.branchName ?? p.branchCode ?? p.branchId,
        p.customerName ?? p.customerBusinessName ?? p.customerId,
        p.saleNumber ?? "",
        p.amount,
        p.paymentMethod,
        p.transactionReference ?? "",
        p.receivedByUserName ?? "",
        p.notes ?? "",
      ]);

      const csv = [header, ...rows]
        .map((r) => r.map(escapeCsv).join(","))
        .join("\n");
      const stamp = new Date().toISOString().slice(0, 10);

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="payments-export-${stamp}.csv"`,
      );
      res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  };
}
