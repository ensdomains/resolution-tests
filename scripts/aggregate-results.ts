import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import type { TestCase, LibraryResults, Network } from "../shared/types";
import { getCaseStatus, getResultsNetwork, parseNetworkArgs } from "../shared";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

interface PackageResults {
  name: string;
  data: LibraryResults & { runFailed?: boolean };
}

// Only results produced on `network` are aggregated; others are left out (not tested)
function loadPackageResults(network: Network): PackageResults[] {
  const packagesDir = join(ROOT, "packages");
  const results: PackageResults[] = [];

  if (!existsSync(packagesDir)) {
    return results;
  }

  for (const pkg of readdirSync(packagesDir)) {
    const resultsPath = join(packagesDir, pkg, "results.json");
    if (existsSync(resultsPath)) {
      const content = readFileSync(resultsPath, "utf-8");
      const data = JSON.parse(content) as LibraryResults;
      if (getResultsNetwork(data) !== network) continue;
      results.push({ name: pkg, data });
    }
  }

  return results;
}

function loadTestCases(): TestCase[] {
  const testCasesPath = join(ROOT, "test-cases.json");
  const content = readFileSync(testCasesPath, "utf-8");
  const data = JSON.parse(content) as TestCase[];
  return data;
}

function generateMarkdown(
  testCases: TestCase[],
  packages: PackageResults[],
  network: Network
): string {
  const readyCases = testCases.filter((tc) => getCaseStatus(tc, network) === "ready");
  const lines: string[] = [];

  lines.push("# ENS Resolution Test Results\n");
  lines.push(`Network: ${network}\n`);
  lines.push(`Generated: ${new Date().toISOString()}\n`);
  lines.push("## Feature Support\n");
  lines.push(
    "| Test Case | " + packages.map((p) => p.name).join(" | ") + " |"
  );
  lines.push("|-----------|" + packages.map(() => ":---:").join("|") + "|");

  for (const testCase of readyCases) {
    const row = [testCase.id];

    for (const pkg of packages) {
      if (pkg.data.runFailed) {
        row.push("⚠️");
        continue;
      }
      const result = pkg.data.results.find((r) => r.caseId === testCase.id);
      if (!result) {
        row.push("-");
      } else if (result.passed) {
        row.push("✅");
      } else {
        row.push("❌");
      }
    }

    lines.push("| " + row.join(" | ") + " |");
  }

  const totals = ["**TOTAL**"];
  for (const pkg of packages) {
    if (pkg.data.runFailed) {
      totals.push("**RUN FAILED**");
    } else {
      const passed = readyCases.filter((testCase) =>
        pkg.data.results.find((r) => r.caseId === testCase.id)?.passed
      ).length;
      totals.push(`**${passed}/${readyCases.length}**`);
    }
  }
  lines.push("| " + totals.join(" | ") + " |");

  lines.push("\n### Legend\n");
  lines.push("- ✅ Pass");
  lines.push("- ❌ Fail");
  lines.push("- `-` Not tested");
  lines.push("- ⚠️ Run failed; case results are not scored");

  return lines.join("\n");
}

function generateCSV(
  testCases: TestCase[],
  packages: PackageResults[],
  network: Network
): string {
  const readyCases = testCases.filter((tc) => getCaseStatus(tc, network) === "ready");
  let csv = "test_case," + packages.map((p) => p.name).join(",") + "\n";

  for (const testCase of readyCases) {
    const row = [testCase.id];

    for (const pkg of packages) {
      if (pkg.data.runFailed) {
        row.push("run_failed");
        continue;
      }
      const result = pkg.data.results.find((r) => r.caseId === testCase.id);
      if (!result) {
        row.push("");
      } else if (result.passed) {
        row.push("pass");
      } else {
        row.push("fail");
      }
    }

    csv += row.join(",") + "\n";
  }

  return csv;
}

function main() {
  let network: Network;
  try {
    const parsed = parseNetworkArgs(process.argv.slice(2));
    if (parsed.rest.length > 0) throw new Error(`Unexpected arguments: ${parsed.rest.join(" ")}`);
    network = parsed.network;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
  const base = network === "mainnet" ? "latest" : network;
  console.log(`Aggregating test results (${network})...\n`);

  const packages = loadPackageResults(network);
  console.log(`Found ${packages.length} results file(s):`);
  packages.forEach((p) => console.log(`  - ${p.name}`));

  if (packages.length === 0) {
    console.log("\nNo results files found. Run tests first.");
    process.exit(0);
  }

  const testCases = loadTestCases();

  const markdown = generateMarkdown(testCases, packages, network);
  const csv = generateCSV(testCases, packages, network);

  const resultsDir = join(ROOT, "results");
  const mdPath = join(resultsDir, `${base}.md`);
  writeFileSync(mdPath, markdown);
  writeFileSync(join(resultsDir, `${base}.csv`), csv);
  spawnSync("bunx", ["--no-install", "prettier", "--write", mdPath], {
    cwd: ROOT,
    stdio: "ignore",
  });

  console.log("\nResults written to:");
  console.log(`  - results/${base}.md`);
  console.log(`  - results/${base}.csv`);

  // Also print markdown to stdout for CI
  console.log("\n" + "=".repeat(60) + "\n");
  console.log(markdown);
}

main();
