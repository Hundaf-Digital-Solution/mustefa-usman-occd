import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import {
  ListUsersUseCase,
  GetUserByIdUseCase,
  CreateUserUseCase,
  UpdateUserUseCase,
  ResetUserPasswordUseCase,
} from "../application/use-cases/index.js";
import {
  CreateUserSchema,
  UpdateUserSchema,
  ResetPasswordSchema,
  ListUsersQuerySchema,
} from "@occd/contracts";
import { SystemRole } from "@occd/config";
import { AuthenticationError } from "../../../shared/errors/app-error.js";

export class UsersController {
  constructor(
    private readonly listUsersUseCase: ListUsersUseCase,
    private readonly getUserByIdUseCase: GetUserByIdUseCase,
    private readonly createUserUseCase: CreateUserUseCase,
    private readonly updateUserUseCase: UpdateUserUseCase,
    private readonly resetUserPasswordUseCase: ResetUserPasswordUseCase,
  ) {}

  private getCaller(req: AppRequest) {
    const user = req.user?.resolved;
    if (!user) {
      throw new AuthenticationError("User is not authenticated or resolved");
    }
    return {
      id: user.id,
      role: user.role as SystemRole,
      branchId: user.branchId,
    };
  }

  listUsers = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const caller = this.getCaller(req);
      const query = ListUsersQuerySchema.parse(req.query);
      const result = await this.listUsersUseCase.execute(caller, query);

      const page = query.page || 1;
      const limit = query.limit || 50;

      res.status(200).json({
        success: true,
        data: result.items,
        pagination: {
          page,
          limit,
          total: result.total,
          totalPages: Math.ceil(result.total / limit) || 1,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  getUserById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const caller = this.getCaller(req);
      const user = await this.getUserByIdUseCase.execute(
        caller,
        req.params.id as string,
      );

      res.status(200).json({
        success: true,
        data: user,
      });
    } catch (error) {
      next(error);
    }
  };

  createUser = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const caller = this.getCaller(req);
      const input = CreateUserSchema.parse(req.body);
      const created = await this.createUserUseCase.execute(caller, input);

      res.status(201).json({
        success: true,
        data: created,
        message: `User ${created.fullName} (${created.username}) created successfully`,
      });
    } catch (error) {
      next(error);
    }
  };

  updateUser = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const caller = this.getCaller(req);
      const input = UpdateUserSchema.parse(req.body);
      const updated = await this.updateUserUseCase.execute(
        caller,
        req.params.id as string,
        input,
      );

      res.status(200).json({
        success: true,
        data: updated,
        message: `User ${updated.fullName} updated successfully`,
      });
    } catch (error) {
      next(error);
    }
  };

  resetPassword = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const caller = this.getCaller(req);
      const input = ResetPasswordSchema.parse(req.body);
      await this.resetUserPasswordUseCase.execute(
        caller,
        req.params.id as string,
        input,
      );

      res.status(200).json({
        success: true,
        message: "Password reset successfully",
      });
    } catch (error) {
      next(error);
    }
  };
}
