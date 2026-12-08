import { beforeEach, describe, expect, it } from "vitest";
import {
  InMemoryOwnedRepository,
  type OwnedDocument,
} from "../../src/repositories/baseRepository";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../../src/types/errors";

interface SampleBusiness extends OwnedDocument {
  name: string;
  city: string;
}

describe("Phase 1: OwnedRepository ownership enforcement", () => {
  let repo: InMemoryOwnedRepository<SampleBusiness>;

  beforeEach(() => {
    repo = new InMemoryOwnedRepository<SampleBusiness>();
  });

  it("creates, reads, lists, updates, and deletes documents for the rightful owner", async () => {
    const created = await repo.create("owner_1", {
      name: "Sharma Sweets",
      city: "Jaipur",
    });

    expect(created.id).toBeTruthy();
    expect(created.ownerId).toBe("owner_1");
    expect(created.createdAt).toBeTruthy();
    expect(created.updatedAt).toBeTruthy();

    const fetched = await repo.getById("owner_1", created.id);
    expect(fetched).toEqual(created);

    const list = await repo.listByOwner("owner_1");
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe("Sharma Sweets");

    const updated = await repo.update("owner_1", created.id, {
      city: "Udaipur",
    });
    expect(updated.name).toBe("Sharma Sweets");
    expect(updated.city).toBe("Udaipur");
    expect(updated.ownerId).toBe("owner_1");
    expect(updated.createdAt).toBe(created.createdAt);

    await repo.delete("owner_1", created.id);
    await expect(repo.getById("owner_1", created.id)).rejects.toThrow(NotFoundError);
  });

  it("blocks cross-owner read, update, delete, and isolates listByOwner", async () => {
    const docA = await repo.create("owner_a", { name: "Shop A", city: "Pune" });
    await repo.create("owner_b", { name: "Shop B", city: "Delhi" });

    await expect(repo.getById("owner_b", docA.id)).rejects.toThrow(ForbiddenError);
    await expect(
      repo.update("owner_b", docA.id, { name: "Hijacked" })
    ).rejects.toThrow(ForbiddenError);
    await expect(repo.delete("owner_b", docA.id)).rejects.toThrow(ForbiddenError);

    // Original record remains completely intact
    const intact = await repo.getById("owner_a", docA.id);
    expect(intact.name).toBe("Shop A");

    const ownerAList = await repo.listByOwner("owner_a");
    expect(ownerAList).toHaveLength(1);
    expect(ownerAList[0].ownerId).toBe("owner_a");
  });

  it("strips immutable ownerId, id, and createdAt if smuggled into update payload", async () => {
    const doc = await repo.create("owner_1", { name: "Fresh Bakes", city: "Surat" });

    const tamperedPatch = {
      name: "Fresh Bakes Studio",
      ownerId: "attacker_99",
      id: "forged_id",
      createdAt: "1999-01-01T00:00:00.000Z",
    } as unknown as Partial<Omit<SampleBusiness, "id" | "ownerId" | "createdAt" | "updatedAt">>;

    const updated = await repo.update("owner_1", doc.id, tamperedPatch);

    expect(updated.name).toBe("Fresh Bakes Studio");
    expect(updated.id).toBe(doc.id);
    expect(updated.ownerId).toBe("owner_1");
    expect(updated.createdAt).toBe(doc.createdAt);
  });

  it("rejects malformed document IDs, owner IDs, and invalid list limits", async () => {
    await expect(repo.getById("owner_1", "../secret")).rejects.toThrow(BadRequestError);
    await expect(repo.getById("", "valid_id_1")).rejects.toThrow(ForbiddenError);
    await expect(
      repo.create("owner_1", { name: "Tea Stall", city: "Indore" }, "bad id!")
    ).rejects.toThrow(BadRequestError);
    await expect(repo.listByOwner("owner_1", { limit: 0 })).rejects.toThrow(BadRequestError);
  });
});
