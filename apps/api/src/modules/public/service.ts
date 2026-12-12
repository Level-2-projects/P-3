import * as repo from "./repo.js";
import type { PublicCenterQuery } from "./schema.js";

export async function listPublicCenters(filters: PublicCenterQuery) {
  return repo.listPublicCenters(filters);
}
