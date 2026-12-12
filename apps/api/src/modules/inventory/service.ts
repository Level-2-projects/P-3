import type { User } from "../../core/db/schema/index.js";
import { InventoryError } from "./errors.js";
import * as repo from "./repo.js";
import type {
  CreateTemperatureLogInput,
  InventoryQuery,
  TemperatureLogQuery,
  UnitEvaluationInput,
  UnitRemovalInput,
} from "./schema.js";

function requireCenterId(actor: User): string {
  if (!actor.centerId) {
    throw new InventoryError("CENTER_NOT_ASSIGNED");
  }
  return actor.centerId;
}

export async function getUnitByNumber(actor: User, unitNumber: string) {
  const unit = await repo.getUnitByNumber(requireCenterId(actor), unitNumber);
  if (!unit) {
    throw new InventoryError("UNIT_NOT_FOUND");
  }
  return unit;
}

export async function listDonationUnits(actor: User, donationId: string) {
  return repo.listDonationUnits(requireCenterId(actor), donationId);
}

export async function listInventory(actor: User, query: InventoryQuery) {
  return repo.listInventory(requireCenterId(actor), query);
}

export async function listExpiredUnits(actor: User) {
  return repo.listExpiredUnits(requireCenterId(actor));
}

export async function createTemperatureLog(input: {
  actor: User;
  data: CreateTemperatureLogInput;
}) {
  return repo.createTemperatureLog(input);
}

export async function listTemperatureLogs(input: {
  actor: User;
  query: TemperatureLogQuery;
}) {
  return repo.listTemperatureLogs(requireCenterId(input.actor), input.query);
}

export async function removeUnit(input: {
  actor: User;
  unitId: string;
  data: UnitRemovalInput;
  requestId: string;
}) {
  return repo.removeUnit(input);
}

export async function evaluateUnit(input: {
  actor: User;
  unitId: string;
  data: UnitEvaluationInput;
  requestId: string;
}) {
  return repo.evaluateUnit(input);
}
