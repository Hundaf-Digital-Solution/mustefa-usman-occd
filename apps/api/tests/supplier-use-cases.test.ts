import { describe, it, expect, beforeEach } from "vitest";
import { type SupplierRepositoryPort } from "../src/modules/procurement/application/ports/supplier-repository.port.js";
import { Supplier } from "../src/modules/procurement/domain/supplier.entity.js";
import { CreateSupplierUseCase } from "../src/modules/procurement/application/use-cases/create-supplier.use-case.js";
import { UpdateSupplierUseCase } from "../src/modules/procurement/application/use-cases/update-supplier.use-case.js";
import { GetSupplierUseCase } from "../src/modules/procurement/application/use-cases/get-supplier.use-case.js";
import { ListSuppliersUseCase } from "../src/modules/procurement/application/use-cases/list-suppliers.use-case.js";
import { type ListSuppliersQuery, Money } from "@occd/contracts";

class InMemorySupplierRepository implements SupplierRepositoryPort {
  private suppliers: Map<string, Supplier> = new Map();

  async findById(id: string): Promise<Supplier | null> {
    const s = this.suppliers.get(id);
    return s ? new Supplier(s.toJSON()) : null;
  }

  async findByCode(code: string): Promise<Supplier | null> {
    for (const s of this.suppliers.values()) {
      if (s.code.toUpperCase() === code.trim().toUpperCase()) {
        return new Supplier(s.toJSON());
      }
    }
    return null;
  }

  async save(supplier: Supplier): Promise<Supplier> {
    this.suppliers.set(supplier.id, new Supplier(supplier.toJSON()));
    return supplier;
  }

  async updateBalances(
    id: string,
    payableDeltaMinor: bigint,
    advanceDeltaMinor: bigint,
  ): Promise<void> {
    const s = this.suppliers.get(id);
    if (!s) throw new Error(`Supplier ${id} not found`);

    if (payableDeltaMinor > 0n) {
      s.recordPayable(Money.fromMinorUnits(payableDeltaMinor));
    } else if (payableDeltaMinor < 0n) {
      s.settlePayable(Money.fromMinorUnits(-payableDeltaMinor));
    }

    if (advanceDeltaMinor > 0n) {
      s.recordAdvance(Money.fromMinorUnits(advanceDeltaMinor));
    } else if (advanceDeltaMinor < 0n) {
      s.consumeAdvance(Money.fromMinorUnits(-advanceDeltaMinor));
    }

    this.suppliers.set(id, new Supplier(s.toJSON()));
  }

  async list(
    query: ListSuppliersQuery,
  ): Promise<{ suppliers: Supplier[]; total: number }> {
    let result = Array.from(this.suppliers.values());

    if (query.isActive !== undefined) {
      result = result.filter((s) => s.isActive === query.isActive);
    }

    if (query.search && query.search.trim().length > 0) {
      const q = query.search.trim().toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          (s.tin && s.tin.toLowerCase().includes(q)),
      );
    }

    const total = result.length;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const paged = result.slice(offset, offset + limit);
    return {
      suppliers: paged.map((s) => new Supplier(s.toJSON())),
      total,
    };
  }
}

describe("Milestone 7: Supplier Application Use Cases", () => {
  let repo: InMemorySupplierRepository;
  let createUseCase: CreateSupplierUseCase;
  let updateUseCase: UpdateSupplierUseCase;
  let getUseCase: GetSupplierUseCase;
  let listUseCase: ListSuppliersUseCase;

  beforeEach(() => {
    repo = new InMemorySupplierRepository();
    createUseCase = new CreateSupplierUseCase(repo);
    updateUseCase = new UpdateSupplierUseCase(repo);
    getUseCase = new GetSupplierUseCase(repo);
    listUseCase = new ListSuppliersUseCase(repo);
  });

  describe("CreateSupplierUseCase", () => {
    it("should successfully create a new supplier and uppercase its code", async () => {
      const result = await createUseCase.execute({
        code: "sup-bgi-01",
        name: "BGI Ethiopia",
        phone: "+251911223344",
        paymentTermsDays: 30,
        creditLimit: "1000000.00",
      });

      expect(result.id).toBeDefined();
      expect(result.code).toBe("SUP-BGI-01");
      expect(result.name).toBe("BGI Ethiopia");
      expect(result.currentPayableBalance).toBe("0.00");
      expect(result.advanceBalance).toBe("0.00");
      expect(result.isActive).toBe(true);
    });

    it("should reject duplicate supplier codes", async () => {
      await createUseCase.execute({
        code: "SUP-HARAR-01",
        name: "Harar Brewery",
        phone: "+251911556677",
      });

      await expect(
        createUseCase.execute({
          code: "sup-harar-01",
          name: "Harar Brewery Second Entry",
          phone: "+251911889900",
        }),
      ).rejects.toThrow("Supplier with code 'SUP-HARAR-01' already exists");
    });
  });

  describe("UpdateSupplierUseCase", () => {
    it("should update existing supplier profile attributes", async () => {
      const created = await createUseCase.execute({
        code: "SUP-BEDELE-01",
        name: "Bedele Brewery",
        phone: "+251911334455",
      });

      const updated = await updateUseCase.execute(created.id, {
        name: "Bedele Brewery SC",
        paymentTermsDays: 60,
        creditLimit: "800000.00",
      });

      expect(updated.name).toBe("Bedele Brewery SC");
      expect(updated.paymentTermsDays).toBe(60);
      expect(updated.creditLimit).toBe("800000.00");
    });

    it("should throw error if supplier not found", async () => {
      await expect(
        updateUseCase.execute("00000000-0000-0000-0000-000000000099", {
          name: "Non-existent",
        }),
      ).rejects.toThrow(
        "Supplier with id '00000000-0000-0000-0000-000000000099' not found",
      );
    });
  });

  describe("GetSupplierUseCase", () => {
    it("should retrieve an existing supplier by ID", async () => {
      const created = await createUseCase.execute({
        code: "SUP-AMBO-01",
        name: "Ambo Mineral Water",
        phone: "+251911445566",
      });

      const retrieved = await getUseCase.execute(created.id);
      expect(retrieved.id).toBe(created.id);
      expect(retrieved.code).toBe("SUP-AMBO-01");
    });

    it("should throw when supplier ID does not exist", async () => {
      await expect(
        getUseCase.execute("00000000-0000-0000-0000-000000000099"),
      ).rejects.toThrow(
        "Supplier with id '00000000-0000-0000-0000-000000000099' not found",
      );
    });
  });

  describe("ListSuppliersUseCase", () => {
    beforeEach(async () => {
      await createUseCase.execute({
        code: "SUP-01",
        name: "Coca-Cola Beverages Africa",
        tin: "0011223344",
        phone: "+251911000001",
        isActive: true,
      });

      await createUseCase.execute({
        code: "SUP-02",
        name: "Heineken Breweries Ethiopia",
        tin: "0055667788",
        phone: "+251911000002",
        isActive: true,
      });

      const inactive = await createUseCase.execute({
        code: "SUP-03",
        name: "Meta Abo Brewery (Inactive)",
        phone: "+251911000003",
        isActive: false,
      });
      // Deactivate directly in repo
      const s = await repo.findById(inactive.id);
      s?.deactivate();
      if (s) await repo.save(s);
    });

    it("should list all suppliers with pagination info", async () => {
      const result = await listUseCase.execute({ page: 1, limit: 10 });
      expect(result.total).toBe(3);
      expect(result.data).toHaveLength(3);
      expect(result.totalPages).toBe(1);
    });

    it("should filter by isActive status", async () => {
      const activeOnly = await listUseCase.execute({ isActive: "true" });
      expect(activeOnly.total).toBe(2);

      const inactiveOnly = await listUseCase.execute({ isActive: "false" });
      expect(inactiveOnly.total).toBe(1);
      expect(inactiveOnly.data[0]!.code).toBe("SUP-03");
    });

    it("should search across name, code, phone, and tin", async () => {
      const searchByName = await listUseCase.execute({ search: "Heineken" });
      expect(searchByName.total).toBe(1);
      expect(searchByName.data[0]!.code).toBe("SUP-02");

      const searchByTin = await listUseCase.execute({ search: "0011223344" });
      expect(searchByTin.total).toBe(1);
      expect(searchByTin.data[0]!.code).toBe("SUP-01");
    });
  });
});
