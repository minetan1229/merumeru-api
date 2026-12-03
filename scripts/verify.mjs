#!/usr/bin/env node
/**
 * Deterministic verification harness for merumeru-api.
 * Runs ESLint, JSDoc static typecheck (tsc --noEmit), and offline unit/integration tests.
 */
import { spawnSync } from "node:child_process";
import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const steps = [
  { name: "lint", cmd: "npm", args: ["run", "lint"] },
  { name: "typecheck", cmd: "npm", args: ["run", "typecheck"] },
];

const testDir = join(process.cwd(), "test");
const hasTests =
  existsSync(testDir) &&
  readdirSync(testDir).some((f) => f.endsWith(".test.js"));

if (hasTests) {
  steps.push({ name: "test", cmd: "npm", args: ["test"] });
}

let failed = false;
for (const step of steps) {
  console.log(`\n[harness] Running ${step.name}...`);
  const res = spawnSync(step.cmd, step.args, { stdio: "inherit", shell: false });
  if (res.status !== 0) {
    console.error(`[harness] FAILED: ${step.name} (exit ${res.status})`);
    failed = true;
  } else {
    console.log(`[harness] PASSED: ${step.name}`);
  }
}

if (failed) {
  console.error("\n[harness] Verification FAILED.");
  process.exit(1);
}
console.log("\n[harness] All checks PASSED.");
