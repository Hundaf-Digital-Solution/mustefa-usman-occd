import { z } from "zod";

export const UniversalCreditLimitDtoSchema = z.object({
  universalCreditLimit: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Must be a valid decimal amount"),
  updatedAt: z.string(),
  updatedBy: z.string().nullable().optional(),
});

export type UniversalCreditLimitDto = z.infer<
  typeof UniversalCreditLimitDtoSchema
>;

export const UpdateUniversalCreditLimitSchema = z.object({
  universalCreditLimit: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Must be a valid non-negative decimal amount")
    .refine((val) => parseFloat(val) >= 0, {
      message: "Universal credit limit cannot be negative",
    }),
});

export type UpdateUniversalCreditLimitInput = z.infer<
  typeof UpdateUniversalCreditLimitSchema
>;
