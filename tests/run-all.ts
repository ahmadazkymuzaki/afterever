import { execSync } from "node:child_process";

const SUITES = [
  "tests/phase1-2.test.ts",
  "tests/phase3-4.test.ts",
  "tests/phase5.test.ts",
  "tests/phase6-7.test.ts",
  "tests/phase8-saas.test.ts",
  "tests/phase9-centralized-settings.test.ts",
  "tests/phase10-whatsapp-baileys.test.ts",
  "tests/phase11-owasp-security.test.ts",
  "tests/phase12-digital-invitations.test.ts",
  "tests/phase13-auth-lan-session.test.ts",
  "tests/phase18-motion-system.test.ts",
  "tests/phase19-superadmin-demo-media-elegan-grey.test.ts",
  "tests/e2e-http.test.ts",
];

for (const suite of SUITES) {
  console.log(`\n========================================`);
  console.log(`Running ${suite}`);
  console.log(`========================================`);
  execSync(`npx.cmd tsx ${suite}`, { stdio: "inherit" });
}

console.log("\nALL EVERAFTER TEST SUITES PASSED SUCCESSFULLY!");
