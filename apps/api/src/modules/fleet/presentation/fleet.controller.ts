import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import {
  CreateVehicleInputSchema,
  UpdateVehicleInputSchema,
  VehiclesQuerySchema,
  AssignDriverInputSchema,
  UnassignDriverInputSchema,
  DriversQuerySchema,
  RecordVehicleLoadingInputSchema,
  VehicleLoadingsQuerySchema,
  RecordVehicleReturnInputSchema,
  VehicleReturnsQuerySchema,
  StartDailyStockSessionInputSchema,
  CloseDailyStockSessionInputSchema,
  ListDailyStockSessionsQuerySchema,
  RequestStockAllocationInputSchema,
  ApproveStockAllocationInputSchema,
  RejectStockAllocationInputSchema,
  DispatchStockAllocationInputSchema,
  ListStockAllocationsQuerySchema,
  VehicleDto,
  DriverDto,
  VehicleBalanceDto,
  VehicleLoadingDocumentDto,
  VehicleReturnDocumentDto,
  DailyStockSessionDto,
  StockAllocationRequestDto,
  ApiResponse,
} from "@occd/contracts";
import { SYSTEM_ROLES } from "@occd/config";
import {
  RegisterVehicleUseCase,
  UpdateVehicleUseCase,
  GetVehicleUseCase,
  ListVehiclesUseCase,
  AssignDriverUseCase,
  UnassignDriverUseCase,
  ListDriversUseCase,
  RecordVehicleLoadingUseCase,
  RecordVehicleReturnUseCase,
  ListVehicleBalancesUseCase,
  ListVehicleLoadingsUseCase,
  ListVehicleReturnsUseCase,
  StartDailyStockSessionUseCase,
  CloseDailyStockSessionUseCase,
  ListDailyStockSessionsUseCase,
  GetDailyStockSessionUseCase,
  RequestStockAllocationUseCase,
  ApproveStockAllocationUseCase,
  RejectStockAllocationUseCase,
  DispatchStockAllocationUseCase,
  ListStockAllocationsUseCase,
  GetStockAllocationUseCase,
} from "../application/use-cases/index.js";
import {
  ValidationError,
  NotFoundError,
  AuthorizationError,
} from "../../../shared/errors/app-error.js";
import { DriverRepositoryPort } from "../application/ports/driver-repository.port.js";

export class FleetController {
  constructor(
    private readonly registerVehicleUseCase: RegisterVehicleUseCase,
    private readonly updateVehicleUseCase: UpdateVehicleUseCase,
    private readonly getVehicleUseCase: GetVehicleUseCase,
    private readonly listVehiclesUseCase: ListVehiclesUseCase,
    private readonly assignDriverUseCase: AssignDriverUseCase,
    private readonly unassignDriverUseCase: UnassignDriverUseCase,
    private readonly listDriversUseCase: ListDriversUseCase,
    private readonly recordVehicleLoadingUseCase: RecordVehicleLoadingUseCase,
    private readonly recordVehicleReturnUseCase: RecordVehicleReturnUseCase,
    private readonly listVehicleBalancesUseCase: ListVehicleBalancesUseCase,
    private readonly listVehicleLoadingsUseCase: ListVehicleLoadingsUseCase,
    private readonly listVehicleReturnsUseCase: ListVehicleReturnsUseCase,
    private readonly driverRepository?: DriverRepositoryPort,
    private readonly startDailyStockSessionUseCase?: StartDailyStockSessionUseCase,
    private readonly closeDailyStockSessionUseCase?: CloseDailyStockSessionUseCase,
    private readonly listDailyStockSessionsUseCase?: ListDailyStockSessionsUseCase,
    private readonly getDailyStockSessionUseCase?: GetDailyStockSessionUseCase,
    private readonly requestStockAllocationUseCase?: RequestStockAllocationUseCase,
    private readonly approveStockAllocationUseCase?: ApproveStockAllocationUseCase,
    private readonly rejectStockAllocationUseCase?: RejectStockAllocationUseCase,
    private readonly dispatchStockAllocationUseCase?: DispatchStockAllocationUseCase,
    private readonly listStockAllocationsUseCase?: ListStockAllocationsUseCase,
    private readonly getStockAllocationUseCase?: GetStockAllocationUseCase,
  ) {}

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
          "Branch ID is required to query fleet or loading operations",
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
        "Forbidden: You are not authorized to access fleet operations for another branch",
      );
    }

    return user.branchId;
  }

  // ============================================================
  // Vehicle Endpoints
  // ============================================================

  registerVehicle = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = CreateVehicleInputSchema.parse(req.body);
      // Validate branch access
      const branchId = this.resolveBranchId(req, parsed.branchId);

      const vehicle = await this.registerVehicleUseCase.execute({
        ...parsed,
        branchId,
      });

      res.status(201).json({
        success: true,
        data: vehicle,
        message: "Vehicle registered successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  updateVehicle = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const vehicleId = String(req.params.id);
      if (!vehicleId || vehicleId === "undefined") {
        throw new ValidationError("Vehicle ID is required in URL path");
      }

      // Ensure caller has access to the vehicle's branch
      const existing = await this.getVehicleUseCase.execute(vehicleId);
      this.resolveBranchId(req, existing.branchId);

      const parsed = UpdateVehicleInputSchema.parse(req.body);
      const updated = await this.updateVehicleUseCase.execute(
        vehicleId,
        parsed,
      );

      res.status(200).json({
        success: true,
        data: updated,
        message: "Vehicle updated successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  getVehicle = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const vehicleId = String(req.params.id);
      if (!vehicleId || vehicleId === "undefined") {
        throw new ValidationError("Vehicle ID is required in URL path");
      }

      const vehicle = await this.getVehicleUseCase.execute(vehicleId);

      // Verify branch isolation for branch admins and drivers
      const user = req.user?.resolved;
      if (
        user &&
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.FINANCE &&
        user.branchId &&
        user.branchId !== vehicle.branchId
      ) {
        throw new AuthorizationError(
          "Forbidden: Cannot access vehicle from another branch",
        );
      }

      res.status(200).json({
        success: true,
        data: vehicle,
        message: "Vehicle retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  listVehicles = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = VehiclesQuerySchema.parse(req.query);
      const user = req.user?.resolved;

      let branchId: string | undefined = query.branchId;
      if (
        user &&
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.FINANCE
      ) {
        branchId = this.resolveBranchId(req, query.branchId);
      }

      const result = await this.listVehiclesUseCase.execute({
        ...query,
        branchId,
      });

      res.status(200).json({
        success: true,
        data: result.data,
        message: "Vehicles retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
          pagination: result.meta,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  getVehicleBalances = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleBalanceDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const vehicleId = String(req.params.id);
      if (!vehicleId || vehicleId === "undefined") {
        throw new ValidationError("Vehicle ID is required in URL path");
      }

      const vehicle = await this.getVehicleUseCase.execute(vehicleId);
      const user = req.user?.resolved;
      if (
        user &&
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.FINANCE &&
        user.branchId &&
        user.branchId !== vehicle.branchId
      ) {
        throw new AuthorizationError(
          "Forbidden: Cannot access vehicle stock from another branch",
        );
      }

      const balances = await this.listVehicleBalancesUseCase.execute(vehicleId);

      res.status(200).json({
        success: true,
        data: balances,
        message: "Vehicle mobile stock balances retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Driver Management Endpoints
  // ============================================================

  listDrivers = async (
    req: AppRequest,
    res: Response<ApiResponse<DriverDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = DriversQuerySchema.parse(req.query);
      const user = req.user?.resolved;

      let branchId: string | undefined = query.branchId;
      if (
        user &&
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.FINANCE
      ) {
        branchId = this.resolveBranchId(req, query.branchId);
      }

      const result = await this.listDriversUseCase.execute({
        ...query,
        branchId,
      });

      res.status(200).json({
        success: true,
        data: result.data,
        message: "Drivers retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
          pagination: result.meta,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  assignDriver = async (
    req: AppRequest,
    res: Response<ApiResponse<DriverDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = AssignDriverInputSchema.parse(req.body);

      // Verify caller has branch rights
      const vehicle = await this.getVehicleUseCase.execute(parsed.vehicleId);
      this.resolveBranchId(req, vehicle.branchId);

      const driver = await this.assignDriverUseCase.execute(parsed);

      res.status(200).json({
        success: true,
        data: driver,
        message: "Driver assigned to vehicle successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  unassignDriver = async (
    req: AppRequest,
    res: Response<ApiResponse<DriverDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = UnassignDriverInputSchema.parse(req.body);

      // Verify caller has branch rights
      const vehicle = await this.getVehicleUseCase.execute(parsed.vehicleId);
      this.resolveBranchId(req, vehicle.branchId);

      const driver = await this.unassignDriverUseCase.execute(parsed);

      res.status(200).json({
        success: true,
        data: driver,
        message: "Driver unassigned from vehicle successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Vehicle Loading Dispatch Manifest Endpoints
  // ============================================================

  recordLoading = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleLoadingDocumentDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = RecordVehicleLoadingInputSchema.parse(req.body);
      const branchId = this.resolveBranchId(req, parsed.branchId);
      const loadedByUserId = req.user?.resolved?.id || req.user?.userId;
      if (!loadedByUserId) {
        throw new AuthorizationError(
          "Authenticated user ID required to record loading",
        );
      }

      const document = await this.recordVehicleLoadingUseCase.execute(
        {
          ...parsed,
          branchId,
        },
        loadedByUserId,
      );

      res.status(201).json({
        success: true,
        data: document,
        message: `Vehicle loading manifest ${document.documentNumber} recorded successfully`,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  listLoadings = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleLoadingDocumentDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = VehicleLoadingsQuerySchema.parse(req.query);
      const user = req.user?.resolved;

      let branchId: string | undefined = query.branchId;
      if (
        user &&
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.FINANCE
      ) {
        branchId = this.resolveBranchId(req, query.branchId);
      }

      const result = await this.listVehicleLoadingsUseCase.execute({
        ...query,
        branchId,
      });

      res.status(200).json({
        success: true,
        data: result.data,
        message: "Vehicle loading documents retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
          pagination: result.meta,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Vehicle Evening Return & Reconciliation Endpoints
  // ============================================================

  recordReturn = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleReturnDocumentDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = RecordVehicleReturnInputSchema.parse(req.body);
      const branchId = this.resolveBranchId(req, parsed.branchId);
      const receivedByUserId = req.user?.resolved?.id || req.user?.userId;
      if (!receivedByUserId) {
        throw new AuthorizationError(
          "Authenticated user ID required to record vehicle return",
        );
      }

      const document = await this.recordVehicleReturnUseCase.execute(
        {
          ...parsed,
          branchId,
        },
        receivedByUserId,
      );

      res.status(201).json({
        success: true,
        data: document,
        message: `Vehicle return reconciliation ${document.documentNumber} recorded successfully`,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  listReturns = async (
    req: AppRequest,
    res: Response<ApiResponse<VehicleReturnDocumentDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const query = VehicleReturnsQuerySchema.parse(req.query);
      const user = req.user?.resolved;

      let branchId: string | undefined = query.branchId;
      if (
        user &&
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.FINANCE
      ) {
        branchId = this.resolveBranchId(req, query.branchId);
      }

      const result = await this.listVehicleReturnsUseCase.execute({
        ...query,
        branchId,
      });

      res.status(200).json({
        success: true,
        data: result.data,
        message: "Vehicle return documents retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
          pagination: result.meta,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Driver Self-Service: My Vehicle & Current Stock
  // ============================================================

  getMyVehicle = async (
    req: AppRequest,
    res: Response<
      ApiResponse<{
        driver: DriverDto;
        vehicle: VehicleDto | null;
        balances: VehicleBalanceDto[];
      }>
    >,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const userId = req.user?.resolved?.id || req.user?.userId;
      if (!userId) {
        throw new AuthorizationError("Authenticated user ID required");
      }

      if (!this.driverRepository) {
        throw new NotFoundError("Driver repository not configured");
      }

      const driverEntity = await this.driverRepository.findByUserId(userId);
      if (!driverEntity) {
        throw new NotFoundError(
          "Driver profile not found for authenticated user",
        );
      }

      let vehicle: VehicleDto | null = null;
      let balances: VehicleBalanceDto[] = [];

      if (driverEntity.assignedVehicleId) {
        vehicle = await this.getVehicleUseCase.execute(
          driverEntity.assignedVehicleId,
        );
        balances = await this.listVehicleBalancesUseCase.execute(
          driverEntity.assignedVehicleId,
        );
      }

      const driverDto: DriverDto = {
        id: driverEntity.id,
        userId: driverEntity.userId,
        fullName: req.user?.resolved?.fullName || "Driver",
        username: req.user?.resolved?.username || "driver",
        phone: null,
        branchId: driverEntity.branchId,
        assignedVehicleId: driverEntity.assignedVehicleId,
        assignedVehiclePlate: vehicle?.plateNumber,
        assignedVehicleCode: vehicle?.code,
        licenseNumber: driverEntity.licenseNumber,
        licenseExpiry: driverEntity.licenseExpiry,
        isActive: driverEntity.isActive,
        createdAt: driverEntity.createdAt,
        updatedAt: driverEntity.updatedAt,
      };

      res.status(200).json({
        success: true,
        data: {
          driver: driverDto,
          vehicle,
          balances,
        },
        message: "Current assigned vehicle and stock retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Daily Stock Session Endpoints
  // ============================================================

  startSession = async (
    req: AppRequest,
    res: Response<ApiResponse<DailyStockSessionDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.startDailyStockSessionUseCase) {
        throw new NotFoundError("StartDailyStockSessionUseCase not configured");
      }
      const parsed = StartDailyStockSessionInputSchema.parse(req.body);
      const branchId = this.resolveBranchId(req, parsed.branchId);
      const openedByUserId = req.user?.resolved?.id || req.user?.userId;
      if (!openedByUserId) {
        throw new AuthorizationError(
          "Authenticated user ID required to start stock session",
        );
      }

      const session = await this.startDailyStockSessionUseCase.execute(
        {
          ...parsed,
          branchId,
        },
        openedByUserId,
      );

      res.status(201).json({
        success: true,
        data: session,
        message: `Daily stock session ${session.sessionNumber} started successfully`,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  listSessions = async (
    req: AppRequest,
    res: Response<ApiResponse<DailyStockSessionDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.listDailyStockSessionsUseCase) {
        throw new NotFoundError("ListDailyStockSessionsUseCase not configured");
      }
      const query = ListDailyStockSessionsQuerySchema.parse(req.query);
      const user = req.user?.resolved;

      let branchId: string | undefined = query.branchId;
      if (
        user &&
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.FINANCE
      ) {
        branchId = this.resolveBranchId(req, query.branchId);
      }

      const result = await this.listDailyStockSessionsUseCase.execute({
        ...query,
        branchId,
      });

      res.status(200).json({
        success: true,
        data: result.items,
        message: "Daily stock sessions retrieved successfully",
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

  getSession = async (
    req: AppRequest,
    res: Response<ApiResponse<DailyStockSessionDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.getDailyStockSessionUseCase) {
        throw new NotFoundError("GetDailyStockSessionUseCase not configured");
      }
      const id = req.params.id as string;
      const session = await this.getDailyStockSessionUseCase.execute(id);

      res.status(200).json({
        success: true,
        data: session,
        message: "Daily stock session retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  closeSession = async (
    req: AppRequest,
    res: Response<ApiResponse<DailyStockSessionDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.closeDailyStockSessionUseCase) {
        throw new NotFoundError("CloseDailyStockSessionUseCase not configured");
      }
      const id = req.params.id as string;
      const parsed = CloseDailyStockSessionInputSchema.parse(req.body);
      const closedByUserId = req.user?.resolved?.id || req.user?.userId;
      if (!closedByUserId) {
        throw new AuthorizationError(
          "Authenticated user ID required to close stock session",
        );
      }

      const session = await this.closeDailyStockSessionUseCase.execute(
        {
          ...parsed,
          id,
        },
        closedByUserId,
      );

      res.status(200).json({
        success: true,
        data: session,
        message: `Daily stock session ${session.sessionNumber} closed and reconciled successfully`,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  // ============================================================
  // Mid-Day Top-Up Stock Allocation Endpoints
  // ============================================================

  requestAllocation = async (
    req: AppRequest,
    res: Response<ApiResponse<StockAllocationRequestDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.requestStockAllocationUseCase) {
        throw new NotFoundError("RequestStockAllocationUseCase not configured");
      }
      const parsed = RequestStockAllocationInputSchema.parse(req.body);
      const requestedByUserId = req.user?.resolved?.id || req.user?.userId;
      if (!requestedByUserId) {
        throw new AuthorizationError(
          "Authenticated user ID required to request stock allocation",
        );
      }

      const allocation = await this.requestStockAllocationUseCase.execute(
        parsed,
        requestedByUserId,
      );

      res.status(201).json({
        success: true,
        data: allocation,
        message: `Stock allocation request ${allocation.requestNumber} submitted successfully`,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  listAllocations = async (
    req: AppRequest,
    res: Response<ApiResponse<StockAllocationRequestDto[]>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.listStockAllocationsUseCase) {
        throw new NotFoundError("ListStockAllocationsUseCase not configured");
      }
      const query = ListStockAllocationsQuerySchema.parse(req.query);
      const user = req.user?.resolved;

      let branchId: string | undefined = query.branchId;
      if (
        user &&
        user.role !== SYSTEM_ROLES.SUPER_ADMIN &&
        user.role !== SYSTEM_ROLES.FINANCE
      ) {
        branchId = this.resolveBranchId(req, query.branchId);
      }

      const result = await this.listStockAllocationsUseCase.execute({
        ...query,
        branchId,
      });

      res.status(200).json({
        success: true,
        data: result.items,
        message: "Stock allocation requests retrieved successfully",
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

  getAllocation = async (
    req: AppRequest,
    res: Response<ApiResponse<StockAllocationRequestDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.getStockAllocationUseCase) {
        throw new NotFoundError("GetStockAllocationUseCase not configured");
      }
      const id = req.params.id as string;
      const allocation = await this.getStockAllocationUseCase.execute(id);

      res.status(200).json({
        success: true,
        data: allocation,
        message: "Stock allocation request retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  approveAllocation = async (
    req: AppRequest,
    res: Response<ApiResponse<StockAllocationRequestDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.approveStockAllocationUseCase) {
        throw new NotFoundError("ApproveStockAllocationUseCase not configured");
      }
      const id = req.params.id as string;
      const parsed = ApproveStockAllocationInputSchema.parse(req.body);
      const reviewedByUserId = req.user?.resolved?.id || req.user?.userId;
      if (!reviewedByUserId) {
        throw new AuthorizationError(
          "Authenticated user ID required to review allocation",
        );
      }

      const allocation = await this.approveStockAllocationUseCase.execute(
        {
          ...parsed,
          id,
        },
        reviewedByUserId,
      );

      res.status(200).json({
        success: true,
        data: allocation,
        message: `Stock allocation request ${allocation.requestNumber} approved successfully`,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  rejectAllocation = async (
    req: AppRequest,
    res: Response<ApiResponse<StockAllocationRequestDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.rejectStockAllocationUseCase) {
        throw new NotFoundError("RejectStockAllocationUseCase not configured");
      }
      const id = req.params.id as string;
      const parsed = RejectStockAllocationInputSchema.parse(req.body);
      const reviewedByUserId = req.user?.resolved?.id || req.user?.userId;
      if (!reviewedByUserId) {
        throw new AuthorizationError(
          "Authenticated user ID required to review allocation",
        );
      }

      const allocation = await this.rejectStockAllocationUseCase.execute(
        {
          ...parsed,
          id,
        },
        reviewedByUserId,
      );

      res.status(200).json({
        success: true,
        data: allocation,
        message: `Stock allocation request ${allocation.requestNumber} rejected`,
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  dispatchAllocation = async (
    req: AppRequest,
    res: Response<ApiResponse<StockAllocationRequestDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.dispatchStockAllocationUseCase) {
        throw new NotFoundError(
          "DispatchStockAllocationUseCase not configured",
        );
      }
      const id = req.params.id as string;
      const parsed = DispatchStockAllocationInputSchema.parse(req.body ?? {});
      const dispatchedByUserId = req.user?.resolved?.id || req.user?.userId;
      if (!dispatchedByUserId) {
        throw new AuthorizationError(
          "Authenticated user ID required to dispatch allocation",
        );
      }

      const allocation = await this.dispatchStockAllocationUseCase.execute(
        { ...parsed, id },
        dispatchedByUserId,
      );

      res.status(200).json({
        success: true,
        data: allocation,
        message: `Stock allocation ${allocation.requestNumber} dispatched to vehicle successfully`,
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
