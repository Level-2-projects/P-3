import { seedCore } from "./1-core.seed.js";
import { seedPolicy } from "./2-policy.seed.js";
import { seedDonors } from "./3-donors.seed.js";
import { seedUnits } from "./4-units.seed.js";

// الترتيب مهم عشان الـ foreign keys
async function main() {
  await seedCore();
  await seedPolicy();
  await seedDonors();
  await seedUnits();
  console.log("Seed done");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
