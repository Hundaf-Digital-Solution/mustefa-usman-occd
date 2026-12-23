import { Response, NextFunction } from "express";
import { AppRequest } from "../../../shared/types/index.js";
import { db } from "../../../infrastructure/database/client.js";
import { branchesTable } from "../../../infrastructure/database/schema/branches.schema.js";
import { usersTable } from "../../../infrastructure/database/schema/users.schema.js";
import { vehiclesTable } from "../../../infrastructure/database/schema/vehicles.schema.js";
import {
  CreateBranchSchema,
  UpdateBranchSchema,
  type BranchDto,
} from "@occd/contracts";
import { eq, count, desc, and, notIlike } from "drizzle-orm";
import {
  ConflictError,
  NotFoundError,
} from "../../../shared/errors/app-error.js";

export class BranchesController {
  listBranches = async (
    _req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const branches = await db
        .select()
        .from(branchesTable)
        .where(
          and(
            eq(branchesTable.isActive, true),
            notIlike(branchesTable.name, "%Test%"),
            notIlike(branchesTable.name, "%FinSale%"),
            notIlike(branchesTable.name, "%Bank Rec%"),
            notIlike(branchesTable.name, "%Expense%"),
            notIlike(branchesTable.name, "%Reversal%"),
            notIlike(branchesTable.name, "%Advance%"),
          ),
        )
        .orderBy(desc(branchesTable.createdAt));

      // Calculate staff and vehicle counts per branch
      const staffCounts = await db
        .select({
          branchId: usersTable.branchId,
          totalStaff: count(usersTable.id),
        })
        .from(usersTable)
        .groupBy(usersTable.branchId);

      const staffMap = new Map<string, number>();
      for (const s of staffCounts) {
        if (s.branchId) staffMap.set(s.branchId, Number(s.totalStaff));
      }

      const vehicleCounts = await db
        .select({
          branchId: vehiclesTable.branchId,
          totalVehicles: count(vehiclesTable.id),
        })
        .from(vehiclesTable)
        .groupBy(vehiclesTable.branchId);

      const vehicleMap = new Map<string, number>();
      for (const v of vehicleCounts) {
        if (v.branchId) vehicleMap.set(v.branchId, Number(v.totalVehicles));
      }

      const dtos: BranchDto[] = branches.map((b) => ({
        id: b.id,
        code: b.code,
        name: b.name,
        region: b.region,
        zone: b.zone ?? null,
        address: b.address ?? null,
        phone: b.phone ?? null,
        isActive: b.isActive,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
        staffCount: staffMap.get(b.id) || 0,
        vehicleCount: vehicleMap.get(b.id) || 0,
      }));

      res.status(200).json({
        success: true,
        data: dtos,
        message: "Operational branches retrieved successfully",
      });
    } catch (error) {
      next(error);
    }
  };

  getBranchById = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const branchId = req.params.id as string;
      const [branch] = await db
        .select()
        .from(branchesTable)
        .where(eq(branchesTable.id, branchId))
        .limit(1);

      if (!branch) {
        throw new NotFoundError(`Branch with id ${branchId} not found`);
      }

      const [staffCountRow] = await db
        .select({ total: count(usersTable.id) })
        .from(usersTable)
        .where(eq(usersTable.branchId, branch.id));

      const [vehicleCountRow] = await db
        .select({ total: count(vehiclesTable.id) })
        .from(vehiclesTable)
        .where(eq(vehiclesTable.branchId, branch.id));

      const dto: BranchDto = {
        id: branch.id,
        code: branch.code,
        name: branch.name,
        region: branch.region,
        zone: branch.zone ?? null,
        address: branch.address ?? null,
        phone: branch.phone ?? null,
        isActive: branch.isActive,
        createdAt: branch.createdAt.toISOString(),
        updatedAt: branch.updatedAt.toISOString(),
        staffCount: Number(staffCountRow?.total || 0),
        vehicleCount: Number(vehicleCountRow?.total || 0),
      };

      res.status(200).json({
        success: true,
        data: dto,
      });
    } catch (error) {
      next(error);
    }
  };

  createBranch = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const input = CreateBranchSchema.parse(req.body);
      const normalizedCode = input.code.trim().toUpperCase();

      const existing = await db.query.branchesTable.findFirst({
        where: (b) => eq(b.code, normalizedCode),
      });

      if (existing) {
        throw new ConflictError(
          `Branch with code "${normalizedCode}" already exists`,
        );
      }

      const [created] = await db
        .insert(branchesTable)
        .values({
          code: normalizedCode,
          name: input.name.trim(),
          region: input.region.trim(),
          zone: input.zone?.trim() || null,
          address: input.address?.trim() || null,
          phone: input.phone?.trim() || null,
          isActive: input.isActive ?? true,
        })
        .returning();

      res.status(201).json({
        success: true,
        data: {
          ...created,
          createdAt: created!.createdAt.toISOString(),
          updatedAt: created!.updatedAt.toISOString(),
          staffCount: 0,
          vehicleCount: 0,
        },
        message: `Branch "${created!.name}" (${created!.code}) created successfully`,
      });
    } catch (error) {
      next(error);
    }
  };

  updateBranch = async (
    req: AppRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const branchId = req.params.id as string;
      const input = UpdateBranchSchema.parse(req.body);

      const existing = await db.query.branchesTable.findFirst({
        where: (b) => eq(b.id, branchId),
      });

      if (!existing) {
        throw new NotFoundError(`Branch with id ${branchId} not found`);
      }

      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (input.name !== undefined) updateData.name = input.name.trim();
      if (input.region !== undefined) updateData.region = input.region.trim();
      if (input.zone !== undefined)
        updateData.zone = input.zone?.trim() || null;
      if (input.address !== undefined)
        updateData.address = input.address?.trim() || null;
      if (input.phone !== undefined)
        updateData.phone = input.phone?.trim() || null;
      if (input.isActive !== undefined) updateData.isActive = input.isActive;

      const [updated] = await db
        .update(branchesTable)
        .set(updateData)
        .where(eq(branchesTable.id, branchId))
        .returning();

      res.status(200).json({
        success: true,
        data: {
          ...updated,
          createdAt: updated!.createdAt.toISOString(),
          updatedAt: updated!.updatedAt.toISOString(),
        },
        message: `Branch "${updated!.name}" updated successfully`,
      });
    } catch (error) {
      next(error);
    }
  };
}
