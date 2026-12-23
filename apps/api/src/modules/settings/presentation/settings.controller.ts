import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import { GetUniversalCreditLimitUseCase } from "../application/use-cases/get-universal-credit-limit.use-case.js";
import { UpdateUniversalCreditLimitUseCase } from "../application/use-cases/update-universal-credit-limit.use-case.js";
import { ApiResponse, UniversalCreditLimitDto } from "@occd/contracts";

export class SettingsController {
  constructor(
    private readonly getUniversalCreditLimitUseCase: GetUniversalCreditLimitUseCase,
    private readonly updateUniversalCreditLimitUseCase: UpdateUniversalCreditLimitUseCase,
  ) {}

  getUniversalCreditLimit = async (
    req: AppRequest,
    res: Response<ApiResponse<UniversalCreditLimitDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.getUniversalCreditLimitUseCase.execute();
      res.status(200).json({
        success: true,
        data: result,
        message: "Universal customer credit limit retrieved successfully",
        meta: {
          timestamp: new Date().toISOString(),
          correlationId: req.correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  };

  updateUniversalCreditLimit = async (
    req: AppRequest,
    res: Response<ApiResponse<UniversalCreditLimitDto>>,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.updateUniversalCreditLimitUseCase.execute(
        req.body,
        req.user?.userId,
      );
      res.status(200).json({
        success: true,
        data: result,
        message:
          "Universal customer credit limit updated successfully across all customer profiles",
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
