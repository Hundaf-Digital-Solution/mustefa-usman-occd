import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import {
  InventoryBalancesQuerySchema,
  WarehouseBalanceDto,
  RecordStockAdjustmentSchema,
  StockAdjustmentResultDto,
  RecordStockReceiptSchema,
  StockReceiptResultDto,
  RecordStockTransferSchema,
  StockTransferResultDto,
  InventoryMovementsQuerySchema,
  InventoryMovementDto,
  InitializeOpeningBalanceSchema,
  OpeningBalanceResultDto,
  ApiResponse,
  StockTransferDto,
  CreateStockTransferSchema,
  ApproveStockTransferSchema,
  DispatchStockTransferSchema,
  ReceiveStockTransferSchema,
  CancelStockTransferSchema,
  ListStockTransfersQuerySchema,
} from "@occd/contracts";
import { SYSTEM_ROLES } from "@occd/config";
import {
  GetWarehouseBalancesUseCase,
  RecordStockAdjustmentUseCase,
  ReceiveStockUseCase,
  TransferStockUseCase,
  ListMovementsUseCase,
  InitializeOpeningBalanceUseCase,
  CreateStockTransferUseCase,
  ApproveStockTransferUseCase,
  DispatchStockTransferUseCase,
  ReceiveStockTransferUseCase,
  CancelStockTransferUseCase,
  ListStockTransfersUseCase,
  GetStockTransferByIdUseCase,
} from "../application/use-cases/index.js";
import {
  ValidationError,
  NotFoundError,
  AuthorizationError,
  BusinessRuleError,
} from "../../../shared/errors/app-error.js";
import {
  BranchReadPort,
  BranchReadModel,
} from "../application/ports/branch-read.port.js";

/**
 * Controller for Warehouse Inventory Management HTTP endpoints
 */
export class InventoryController {
  constructor(
    private readonly getWarehouseBalancesUseCase: GetWarehouseBalancesUseCase,
    private readonly recordStockAdjustmentUseCase: RecordStockAdjustmentUseCase,
    private readonly receiveStockUseCase: ReceiveStockUseCase,
    private readonly transferStockUseCase: TransferStockUseCase,
    private readonly listMovementsUseCase: ListMovementsUseCase,
    private readonly initializeOpeningBalanceUseCase: InitializeOpeningBalanceUseCase,
    private readonly branchReadPort?: BranchReadPort,
    private readonly createStockTransferUseCase?: CreateStockTransferUseCase,
    private readonly approveStockTransferUseCase?: ApproveStockTransferUseCase,
    private readonly dispatchStockTransferUseCase?: DispatchStockTransferUseCase,
    private readonly receiveStockTransferUseCase?: ReceiveStockTransferUseCase,
    private readonly cancelStockTransferUseCase?: CancelStockTransferUseCase,
    private readonly listStockTransfersUseCase?: ListStockTransfersUseCase,
    private readonly getStockTransferByIdUseCase?: GetStockTransferByIdUseCase,
  ) {}

  /**
   * GET /api/v1/inventory/branches
   * Returns list of operational distribution branches
   */
  listBranches = async (
    req: AppRequest,
    res: Response<ApiResponse<BranchReadModel[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const branches = this.branchReadPort
        ? await this.branchReadPort.listBranches()
        : [];
      res.status(200).json({
        success: true,
        data: branches,
        message: "Operational branches retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * Helper: Resolves authoritative branch context for current user
   */
  private resolveBranchId(
    req: AppRequest,
    requestedBranchId?: string | null,
  ): string {
    const user = req.user?.resolved;
    const isGlobal =
      user?.role === SYSTEM_ROLES.SUPER_ADMIN ||
      user?.role === SYSTEM_ROLES.FINANCE;

    if (isGlobal) {
      const branchId = requestedBranchId?.trim() || user?.branchId;
      if (!branchId) {
        throw new ValidationError(
          "Branch ID is required to query inventory balances",
        );
      }
      return branchId;
    }

    if (!user?.branchId) {
      throw new AuthorizationError(
        "User is not assigned to an operational branch",
      );
    }

    if (requestedBranchId && requestedBranchId.trim() !== user.branchId) {
      throw new AuthorizationError(
        "Forbidden: You are not authorized to access operational data for another branch",
      );
    }

    return user.branchId;
  }

  /**
   * GET /api/v1/inventory/balances
   * List warehouse stock balances with catalog enrichment and crate breakdowns
   */
  listBalances = async (
    req: AppRequest,
    res: Response<ApiResponse<WarehouseBalanceDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = InventoryBalancesQuerySchema.parse(req.query);
      const branchId = this.resolveBranchId(req, query.branchId);

      const result = await this.getWarehouseBalancesUseCase.execute({
        branchId,
        search: query.search,
        packagingType: query.packagingType,
        lowStockOnly: query.lowStockOnly,
        page: query.page,
        limit: query.limit,
      });

      res.status(200).json({
        success: true,
        data: result.items,
        message: "Warehouse inventory balances retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
          pagination: {
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/inventory/balances/:variantId
   * Retrieve stock balance for a specific variant in a branch
   */
  getBalanceByVariant = async (
    req: AppRequest,
    res: Response<ApiResponse<WarehouseBalanceDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const variantId = String(req.params.variantId || "").trim();
      if (!variantId) {
        throw new ValidationError("Variant ID parameter is required");
      }

      const branchId = this.resolveBranchId(
        req,
        req.query.branchId as string | undefined,
      );

      const result = await this.getWarehouseBalancesUseCase.execute({
        branchId,
        variantId,
        page: 1,
        limit: 1,
      });

      if (result.items.length === 0) {
        throw new NotFoundError(
          `Warehouse inventory balance for variant ${variantId} not found in branch ${branchId}`,
        );
      }

      res.status(200).json({
        success: true,
        data: result.items[0]!,
        message: "Warehouse inventory balance retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/adjustments
   * Record an authorized physical stock adjustment
   */
  recordStockAdjustment = async (
    req: AppRequest,
    res: Response<ApiResponse<StockAdjustmentResultDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const command = RecordStockAdjustmentSchema.parse(req.body);
      const branchId = this.resolveBranchId(req, command.branchId);

      const result = await this.recordStockAdjustmentUseCase.execute({
        ...command,
        branchId,
        performedByUserId: req.user?.userId ?? null,
      });

      res.status(201).json({
        success: true,
        data: result,
        message: "Stock adjustment recorded successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/receipts
   * Receive supplier / factory shipment into warehouse inventory
   */
  receiveStock = async (
    req: AppRequest,
    res: Response<ApiResponse<StockReceiptResultDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const command = RecordStockReceiptSchema.parse(req.body);
      const branchId = this.resolveBranchId(req, command.branchId);

      const result = await this.receiveStockUseCase.execute({
        ...command,
        branchId,
        performedByUserId: req.user?.userId ?? null,
      });

      res.status(201).json({
        success: true,
        data: result,
        message: "Stock receipt recorded successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/transfers
   * Transfer inventory between branch depots
   */
  transferStock = async (
    req: AppRequest,
    res: Response<ApiResponse<StockTransferResultDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const command = RecordStockTransferSchema.parse(req.body);
      const sourceBranchId = this.resolveBranchId(req, command.sourceBranchId);

      const result = await this.transferStockUseCase.execute({
        ...command,
        sourceBranchId,
        performedByUserId: req.user?.userId ?? null,
      });

      res.status(201).json({
        success: true,
        data: result,
        message: "Stock transfer recorded successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/transfers (or /api/v1/inventory/transfers/orders)
   * Create or request an inter-branch stock transfer
   */
  createStockTransfer = async (
    req: AppRequest,
    res: Response<ApiResponse<StockTransferDto | StockTransferResultDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const isOrder =
        req.body?.isOrder === true ||
        req.body?.submitDirectly !== undefined ||
        req.body?.vehicleId !== undefined ||
        req.body?.driverId !== undefined ||
        req.path.includes("/orders");

      if (!isOrder || !this.createStockTransferUseCase) {
        return this.transferStock(
          req,
          res as Parameters<typeof this.transferStock>[1],
          next,
        );
      }
      const command = CreateStockTransferSchema.parse(req.body);
      const sourceBranchId = this.resolveBranchId(req, command.sourceBranchId);

      const result = await this.createStockTransferUseCase.execute({
        ...command,
        sourceBranchId,
        performedByUserId: req.user?.userId ?? null,
      });

      res.status(201).json({
        success: true,
        data: result,
        message: "Inter-branch stock transfer created successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/inventory/transfers
   * List inter-branch stock transfers with status and branch scoping
   */
  listStockTransfers = async (
    req: AppRequest,
    res: Response<ApiResponse<StockTransferDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.listStockTransfersUseCase) {
        throw new BusinessRuleError(
          "Stock transfers listing use case not configured",
        );
      }
      const query = ListStockTransfersQuerySchema.parse(req.query);
      const user = req.user?.resolved;
      const isGlobal =
        user?.role === SYSTEM_ROLES.SUPER_ADMIN ||
        user?.role === SYSTEM_ROLES.FINANCE;

      const branchId = isGlobal ? undefined : (user?.branchId ?? undefined);

      const result = await this.listStockTransfersUseCase.execute({
        ...query,
        branchId,
        startDate: query.startDate ? new Date(query.startDate) : undefined,
        endDate: query.endDate ? new Date(query.endDate) : undefined,
      });

      res.status(200).json({
        success: true,
        data: result.items,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
          pagination: {
            page: result.page,
            limit: result.limit,
            total: result.total,
            totalPages: result.totalPages,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/inventory/transfers/:id
   * Retrieve complete stock transfer order details with items and tracking
   */
  getStockTransferById = async (
    req: AppRequest,
    res: Response<ApiResponse<StockTransferDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.getStockTransferByIdUseCase) {
        throw new BusinessRuleError(
          "Get stock transfer use case not configured",
        );
      }
      const id = String(req.params.id || "").trim();
      if (!id) {
        throw new ValidationError("Transfer ID is required");
      }
      const result = await this.getStockTransferByIdUseCase.execute(id);

      res.status(200).json({
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/transfers/:id/approve
   * Approve a requested stock transfer
   */
  approveStockTransfer = async (
    req: AppRequest,
    res: Response<ApiResponse<StockTransferDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.approveStockTransferUseCase) {
        throw new BusinessRuleError(
          "Approve stock transfer use case not configured",
        );
      }
      const id = String(req.params.id || "").trim();
      if (!id) {
        throw new ValidationError("Transfer ID is required");
      }
      const body = ApproveStockTransferSchema.parse(req.body);
      const result = await this.approveStockTransferUseCase.execute({
        transferId: id,
        performedByUserId: req.user!.userId,
        notes: body.notes,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: "Stock transfer approved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/transfers/:id/dispatch
   * Dispatch stock transfer: deducts stock from source depot into IN_TRANSIT
   */
  dispatchStockTransfer = async (
    req: AppRequest,
    res: Response<ApiResponse<StockTransferDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.dispatchStockTransferUseCase) {
        throw new BusinessRuleError(
          "Dispatch stock transfer use case not configured",
        );
      }
      const id = String(req.params.id || "").trim();
      if (!id) {
        throw new ValidationError("Transfer ID is required");
      }
      const body = DispatchStockTransferSchema.parse(req.body);
      const result = await this.dispatchStockTransferUseCase.execute({
        transferId: id,
        performedByUserId: req.user!.userId,
        vehicleId: body.vehicleId,
        driverId: body.driverId,
        notes: body.notes,
        dispatchedItems: body.dispatchedItems,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: "Stock transfer dispatched and isolated in-transit",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/transfers/:id/receive
   * Receive stock transfer at destination branch, logging good units and transit breakage
   */
  receiveStockTransfer = async (
    req: AppRequest,
    res: Response<ApiResponse<StockTransferDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.receiveStockTransferUseCase) {
        throw new BusinessRuleError(
          "Receive stock transfer use case not configured",
        );
      }
      const id = String(req.params.id || "").trim();
      if (!id) {
        throw new ValidationError("Transfer ID is required");
      }
      const body = ReceiveStockTransferSchema.parse(req.body);
      const result = await this.receiveStockTransferUseCase.execute({
        transferId: id,
        performedByUserId: req.user!.userId,
        notes: body.notes,
        items: body.items,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: "Stock transfer received at destination branch",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/transfers/:id/cancel
   * Cancel an un-dispatched stock transfer
   */
  cancelStockTransfer = async (
    req: AppRequest,
    res: Response<ApiResponse<StockTransferDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.cancelStockTransferUseCase) {
        throw new BusinessRuleError(
          "Cancel stock transfer use case not configured",
        );
      }
      const id = String(req.params.id || "").trim();
      if (!id) {
        throw new ValidationError("Transfer ID is required");
      }
      const body = CancelStockTransferSchema.parse(req.body);
      const result = await this.cancelStockTransferUseCase.execute({
        transferId: id,
        performedByUserId: req.user!.userId,
        reason: body.reason,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: "Stock transfer cancelled",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /api/v1/inventory/movements
   * Query the append-only stock movement audit ledger
   */
  listMovements = async (
    req: AppRequest,
    res: Response<ApiResponse<InventoryMovementDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = InventoryMovementsQuerySchema.parse(req.query);
      const user = req.user?.resolved;
      const isGlobal =
        user?.role === SYSTEM_ROLES.SUPER_ADMIN ||
        user?.role === SYSTEM_ROLES.FINANCE;

      const branchId = isGlobal
        ? query.branchId?.trim() || undefined
        : (user?.branchId ?? undefined);

      const result = await this.listMovementsUseCase.execute({
        branchId,
        variantId: query.variantId,
        movementType: query.movementType,
        referenceType: query.referenceType,
        referenceId: query.referenceId,
        performedByUserId: query.performedByUserId,
        startDate: query.startDate,
        endDate: query.endDate,
        page: query.page,
        limit: query.limit,
      });

      res.status(200).json({
        success: true,
        data: result.items,
        message: "Inventory movements retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
          pagination: {
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
          },
        },
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /api/v1/inventory/opening-balance (and /opening-balances)
   * Initialize opening stock balances for branch warehouse onboarding
   */
  initializeOpeningBalance = async (
    req: AppRequest,
    res: Response<ApiResponse<OpeningBalanceResultDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const command = InitializeOpeningBalanceSchema.parse(req.body);

      const result = await this.initializeOpeningBalanceUseCase.execute({
        ...command,
        performedByUserId: req.user?.userId ?? null,
      });

      res.status(201).json({
        success: true,
        data: result,
        message: "Opening balance initialized successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };
}
