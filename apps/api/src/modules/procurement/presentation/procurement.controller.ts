import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import {
  CreateSupplierInputSchema,
  UpdateSupplierInputSchema,
  ListSuppliersQuerySchema,
  CreatePurchaseOrderInputSchema,
  CreateGoodsReceiptInputSchema,
  CreatePurchaseInvoiceInputSchema,
  CreateSupplierPaymentInputSchema,
  CreateSupplierAdvanceInputSchema,
  ApplySupplierAdvanceInputSchema,
  InitializeOpeningValuationInputSchema,
  type ApiResponse,
} from "@occd/contracts";
import {
  CreateSupplierUseCase,
  UpdateSupplierUseCase,
  GetSupplierUseCase,
  ListSuppliersUseCase,
  CreatePurchaseOrderUseCase,
  ApprovePurchaseOrderUseCase,
  GetPurchaseOrderUseCase,
  ListPurchaseOrdersUseCase,
  ReceiveGoodsUseCase,
  GetGoodsReceiptUseCase,
  ListGoodsReceiptsUseCase,
  PostPurchaseInvoiceUseCase,
  GetPurchaseInvoiceUseCase,
  ListPurchaseInvoicesUseCase,
  RecordSupplierPaymentUseCase,
  RecordSupplierAdvanceUseCase,
  ApplySupplierAdvanceUseCase,
} from "../application/use-cases/index.js";
import { InitializeOpeningValuationUseCase } from "../application/use-cases/initialize-opening-valuation.use-case.js";
import { GetInventoryValuationUseCase } from "../application/use-cases/get-inventory-valuation.use-case.js";
import { ListInventoryValuationsUseCase } from "../application/use-cases/list-inventory-valuations.use-case.js";
import {
  ValidationError,
  NotFoundError,
  AuthorizationError,
} from "../../../shared/errors/app-error.js";
import { SYSTEM_ROLES } from "@occd/config";

export class ProcurementController {
  constructor(
    private readonly createSupplierUseCase: CreateSupplierUseCase,
    private readonly updateSupplierUseCase: UpdateSupplierUseCase,
    private readonly getSupplierUseCase: GetSupplierUseCase,
    private readonly listSuppliersUseCase: ListSuppliersUseCase,
    private readonly createPurchaseOrderUseCase: CreatePurchaseOrderUseCase,
    private readonly approvePurchaseOrderUseCase: ApprovePurchaseOrderUseCase,
    private readonly getPurchaseOrderUseCase: GetPurchaseOrderUseCase,
    private readonly listPurchaseOrdersUseCase: ListPurchaseOrdersUseCase,
    private readonly receiveGoodsUseCase: ReceiveGoodsUseCase,
    private readonly getGoodsReceiptUseCase: GetGoodsReceiptUseCase,
    private readonly listGoodsReceiptsUseCase: ListGoodsReceiptsUseCase,
    private readonly postPurchaseInvoiceUseCase: PostPurchaseInvoiceUseCase,
    private readonly getPurchaseInvoiceUseCase: GetPurchaseInvoiceUseCase,
    private readonly listPurchaseInvoicesUseCase: ListPurchaseInvoicesUseCase,
    private readonly recordSupplierPaymentUseCase: RecordSupplierPaymentUseCase,
    private readonly recordSupplierAdvanceUseCase: RecordSupplierAdvanceUseCase,
    private readonly applySupplierAdvanceUseCase: ApplySupplierAdvanceUseCase,
    private readonly initializeOpeningValuationUseCase: InitializeOpeningValuationUseCase,
    private readonly getInventoryValuationUseCase: GetInventoryValuationUseCase,
    private readonly listInventoryValuationsUseCase: ListInventoryValuationsUseCase,
  ) {}

  private getUserInfo(req: AppRequest) {
    const resolved = req.user?.resolved;
    const fallback = req.user as
      | {
          role?: string;
          branchId?: string | null;
          id?: string;
          userId?: string;
        }
      | undefined;
    return {
      id: resolved?.id || req.user?.userId || fallback?.id || "",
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

  private enforceBranchAccess(
    user: { role?: string; branchId?: string | null },
    branchId?: string | null,
  ): string {
    if (user.role === SYSTEM_ROLES.SUPER_ADMIN) {
      if (!branchId)
        throw new ValidationError(
          "branchId query parameter is required for SUPER_ADMIN.",
        );
      return branchId;
    }
    if (!user.branchId) {
      throw new AuthorizationError(
        "User is not associated with any active branch.",
      );
    }
    if (branchId && branchId !== user.branchId) {
      throw new AuthorizationError(
        "Access denied to another branch's procurement resources.",
      );
    }
    return user.branchId;
  }

  // ==========================================
  // Supplier Handlers
  // ==========================================

  createSupplier = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateSupplierInputSchema.parse(req.body);
      const result = await this.createSupplierUseCase.execute(input);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  updateSupplier = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const input = UpdateSupplierInputSchema.parse(req.body);
      const result = await this.updateSupplierUseCase.execute(id, input);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  getSupplier = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const result = await this.getSupplierUseCase.execute(id);
      if (!result) {
        throw new NotFoundError(`Supplier with ID '${id}' not found`);
      }
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  listSuppliers = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = ListSuppliersQuerySchema.parse(req.query);
      const result = await this.listSuppliersUseCase.execute(query);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Purchase Order Handlers
  // ==========================================

  createPurchaseOrder = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreatePurchaseOrderInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      this.enforceBranchAccess(user, input.branchId);

      const result = await this.createPurchaseOrderUseCase.execute(
        input,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  approvePurchaseOrder = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const user = this.getUserInfo(req);
      const result = await this.approvePurchaseOrderUseCase.execute(
        id,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  getPurchaseOrder = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const result = await this.getPurchaseOrderUseCase.execute(id);
      if (!result) {
        throw new NotFoundError(`Purchase Order with ID '${id}' not found`);
      }
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  listPurchaseOrders = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const reqBranch = req.query.branchId as string | undefined;
      const effectiveBranchId =
        user.role === SYSTEM_ROLES.SUPER_ADMIN
          ? reqBranch
          : (user.branchId ?? undefined);

      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit
        ? parseInt(req.query.limit as string, 10)
        : 20;
      const supplierId = req.query.supplierId as string | undefined;
      const status = req.query.status as Parameters<
        typeof this.listPurchaseOrdersUseCase.execute
      >[0]["status"];

      const result = await this.listPurchaseOrdersUseCase.execute({
        branchId: effectiveBranchId,
        supplierId,
        status,
        page,
        limit,
      });

      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Goods Receipt Handlers
  // ==========================================

  receiveGoods = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateGoodsReceiptInputSchema.parse(req.body);
      const user = this.getUserInfo(req);

      const result = await this.receiveGoodsUseCase.execute(input, user.id);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  getGoodsReceipt = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const result = await this.getGoodsReceiptUseCase.execute(id);
      if (!result) {
        throw new NotFoundError(`Goods Receipt with ID '${id}' not found`);
      }
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  listGoodsReceipts = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const reqBranch = req.query.branchId as string | undefined;
      const effectiveBranchId =
        user.role === SYSTEM_ROLES.SUPER_ADMIN
          ? reqBranch
          : (user.branchId ?? undefined);

      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit
        ? parseInt(req.query.limit as string, 10)
        : 20;
      const purchaseOrderId = req.query.purchaseOrderId as string | undefined;
      const supplierId = req.query.supplierId as string | undefined;

      const result = await this.listGoodsReceiptsUseCase.execute({
        branchId: effectiveBranchId,
        purchaseOrderId,
        supplierId,
        page,
        limit,
      });

      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Purchase Invoice Handlers
  // ==========================================

  postPurchaseInvoice = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreatePurchaseInvoiceInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      this.enforceBranchAccess(user, input.branchId);

      const result = await this.postPurchaseInvoiceUseCase.execute(
        input,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  getPurchaseInvoice = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const id = this.getParamId(req);
      const result = await this.getPurchaseInvoiceUseCase.execute(id);
      if (!result) {
        throw new NotFoundError(`Purchase Invoice with ID '${id}' not found`);
      }
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  listPurchaseInvoices = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const reqBranch = req.query.branchId as string | undefined;
      const effectiveBranchId =
        user.role === SYSTEM_ROLES.SUPER_ADMIN
          ? reqBranch
          : (user.branchId ?? undefined);

      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit
        ? parseInt(req.query.limit as string, 10)
        : 20;
      const supplierId = req.query.supplierId as string | undefined;
      const status = req.query.status as Parameters<
        typeof this.listPurchaseInvoicesUseCase.execute
      >[0]["paymentStatus"];

      const result = await this.listPurchaseInvoicesUseCase.execute({
        branchId: effectiveBranchId,
        supplierId,
        paymentStatus: status,
        page,
        limit,
      });

      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Supplier Settlements & Advances
  // ==========================================

  recordSupplierPayment = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateSupplierPaymentInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      this.enforceBranchAccess(user, input.branchId);

      const result = await this.recordSupplierPaymentUseCase.execute(
        input,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  recordSupplierAdvance = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateSupplierAdvanceInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      this.enforceBranchAccess(user, input.branchId);

      const result = await this.recordSupplierAdvanceUseCase.execute(
        input,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  applySupplierAdvance = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = ApplySupplierAdvanceInputSchema.parse(req.body);
      const user = this.getUserInfo(req);

      const result = await this.applySupplierAdvanceUseCase.execute(
        input,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  // ==========================================
  // Opening Valuation Cutover & Inventory Valuations
  // ==========================================

  initializeOpeningValuation = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = InitializeOpeningValuationInputSchema.parse(req.body);
      const user = this.getUserInfo(req);
      this.enforceBranchAccess(user, input.branchId);

      const result = await this.initializeOpeningValuationUseCase.execute(
        input,
        user.id,
      );
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  };

  getInventoryValuation = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const variantId = this.getParamId(req, "variantId");
      const user = this.getUserInfo(req);
      const branchId = this.enforceBranchAccess(
        user,
        req.query.branchId as string | undefined,
      );

      const result = await this.getInventoryValuationUseCase.execute(
        branchId,
        variantId,
      );
      if (!result) {
        throw new NotFoundError(
          `Inventory valuation not found for variant '${variantId}' at branch '${branchId}'`,
        );
      }
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  listInventoryValuations = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const user = this.getUserInfo(req);
      const branchId = this.enforceBranchAccess(
        user,
        req.query.branchId as string | undefined,
      );

      const result =
        await this.listInventoryValuationsUseCase.execute(branchId);
      const response: ApiResponse<typeof result> = {
        success: true,
        data: result,
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };
}
