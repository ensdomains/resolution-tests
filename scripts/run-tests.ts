import { readdirSync, existsSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import type { TestCase, LibraryResults, Network } from "../shared/types";
import { NETWORK_CHAIN_IDS, getCaseStatus, getResultsNetwork, parseNetworkArgs } from "../shared";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const PACKAGES_DIR = join(ROOT, "packages");

type Language = "typescript" | "python" | "rust" | "go" | "zig" | "csharp";

interface PackageInfo {
  name: string;
  path: string;
  language: Language;
}

function hasCsproj(pkgPath: string): boolean {
  try {
    return readdirSync(pkgPath).some((f) => f.endsWith(".csproj"));
  } catch {
    return false;
  }
}

function detectLanguage(pkgPath: string): Language | null {
  if (existsSync(join(pkgPath, "package.json"))) return "typescript";
  if (existsSync(join(pkgPath, "Cargo.toml"))) return "rust";
  if (existsSync(join(pkgPath, "pyproject.toml"))) return "python";
  if (existsSync(join(pkgPath, "go.mod"))) return "go";
  if (existsSync(join(pkgPath, "build.zig"))) return "zig";
  if (hasCsproj(pkgPath)) return "csharp";
  return null;
}

function discoverPackages(filterLanguage?: string): PackageInfo[] {
  const packages: PackageInfo[] = [];

  if (!existsSync(PACKAGES_DIR)) {
    return packages;
  }

  for (const pkg of readdirSync(PACKAGES_DIR)) {
    const pkgPath = join(PACKAGES_DIR, pkg);
    const language = detectLanguage(pkgPath);

    if (!language) continue;
    if (filterLanguage && language !== filterLanguage) continue;

    packages.push({ name: pkg, path: pkgPath, language });
  }

  return packages;
}

function resolvePythonCommand(pkgPath: string): { command: string; args: string[] } {
  // Prefer uv when available for reproducible local envs
  const uvCheck = spawnSync("uv", ["--version"], { stdio: "ignore" });
  if (uvCheck.status === 0) {
    const sync = spawnSync("uv", ["sync", "--locked"], {
      cwd: pkgPath,
      stdio: "inherit",
      env: process.env,
    });
    if (sync.status !== 0) {
      throw new Error(`Failed to sync Python dependencies for ${pkgPath}`);
    }
    return { command: "uv", args: ["run", "--locked", "pytest", "-v", "--tb=short"] };
  }

  const pythonCheck = spawnSync("python3", ["--version"], { stdio: "ignore" });
  const python = pythonCheck.status === 0 ? "python3" : "python";
  const venvPython = join(pkgPath, ".venv", "bin", "python");
  if (!existsSync(venvPython)) {
    const venv = spawnSync(python, ["-m", "venv", ".venv"], {
      cwd: pkgPath,
      stdio: "inherit",
      env: process.env,
    });
    if (venv.status !== 0) {
      throw new Error(`Failed to create Python venv for ${pkgPath}`);
    }
  }

  const install = spawnSync(
    venvPython,
    ["-m", "pip", "install", "-c", "constraints.txt", "-e", "."],
    {
      cwd: pkgPath,
      stdio: "inherit",
      env: process.env,
    }
  );
  if (install.status !== 0) {
    throw new Error(`Failed to install Python dependencies for ${pkgPath}`);
  }

  return { command: venvPython, args: ["-m", "pytest", "-v", "--tb=short"] };
}

function runTests(pkg: PackageInfo, env: NodeJS.ProcessEnv): boolean {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`Running tests for ${pkg.name} (${pkg.language})`);
  console.log("=".repeat(60));

  // A failed setup or test run must not reuse a checked-in result from an earlier run.
  rmSync(join(pkg.path, "results.json"), { force: true });

  let command: string;
  let args: string[];

  switch (pkg.language) {
    case "typescript":
      command = "bun";
      args = ["test"];
      break;
    case "python": {
      try {
        ({ command, args } = resolvePythonCommand(pkg.path));
      } catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        return false;
      }
      break;
    }
    case "rust":
      command = "cargo";
      // Single-threaded so packages can safely aggregate results.json
      args = ["test", "--", "--test-threads=1"];
      break;
    case "go":
      command = "go";
      args = ["test", "./..."];
      break;
    case "zig":
      command = "zig";
      args = ["build", "test"];
      break;
    case "csharp":
      command = "dotnet";
      // Disable collection parallelization so packages can safely aggregate results.json
      // (RunSettings keys are case-sensitive: xUnit.*)
      args = ["test", "--", "xUnit.ParallelizeTestCollections=false"];
      break;
    default:
      console.log(`Unknown language: ${pkg.language}`);
      return false;
  }

  const result = spawnSync(command, args, {
    cwd: pkg.path,
    stdio: "inherit",
    env,
  });

  stampNetwork(pkg.path, env.NETWORK as Network);
  return result.status === 0;
}

// Record which network a package's results.json came from, so a later run on another
// network never scores it (packages write results.json without knowing the network)
function stampNetwork(pkgPath: string, network: Network) {
  const resultsPath = join(pkgPath, "results.json");
  if (!existsSync(resultsPath)) return;
  const data = JSON.parse(readFileSync(resultsPath, "utf-8")) as LibraryResults;
  writeFileSync(resultsPath, JSON.stringify({ ...data, network }, null, 2) + "\n");
}

function loadTestCases(): TestCase[] {
  const testCasesPath = join(ROOT, "test-cases.json");
  const content = readFileSync(testCasesPath, "utf-8");
  const data = JSON.parse(content) as TestCase[];
  return data;
}

type LibraryRunResults = LibraryResults & { runFailed?: boolean };

// Results from another network (e.g. packages skipped by a language filter) count as not tested
function loadLibraryResults(pkgPath: string, network: Network): LibraryRunResults | null {
  const resultsPath = join(pkgPath, "results.json");
  if (!existsSync(resultsPath)) {
    return null;
  }
  const content = readFileSync(resultsPath, "utf-8");
  const results = JSON.parse(content) as LibraryRunResults;
  return getResultsNetwork(results) === network ? results : null;
}

function generateFeatureTable(
  packages: PackageInfo[],
  testCases: TestCase[],
  failedPackages: ReadonlySet<string>,
  network: Network
): { console: string; markdown: string } {
  // Load results for each package
  const allResults: { pkg: PackageInfo; results: LibraryRunResults | null; runFailed: boolean }[] = [];
  for (const pkg of packages) {
    const results = loadLibraryResults(pkg.path, network);
    const runFailed = results?.runFailed === true || (failedPackages.has(pkg.name) && !results);
    allResults.push({ pkg, results, runFailed });
  }

  // Filter to only test cases that are "ready" on this network
  const readyCases = testCases.filter((tc) => getCaseStatus(tc, network) === "ready");

  // Calculate column widths for console output
  const idWidth = Math.max(
    "Test Case".length,
    ...readyCases.map((tc) => tc.id.length)
  );
  const libWidth = Math.max(6, ...packages.map((p) => p.name.length));

  const consoleLines: string[] = [];
  const mdLines: string[] = [];

  // Console header
  const headerCols = [
    "Test Case".padEnd(idWidth),
    ...packages.map((p) => p.name.padEnd(libWidth)),
  ];
  consoleLines.push(headerCols.join(" | "));
  consoleLines.push(
    headerCols.map((col) => "-".repeat(col.length)).join("-+-")
  );

  // Markdown header
  mdLines.push("# ENS Resolution Test Results\n");
  mdLines.push(`Network: ${network}\n`);
  mdLines.push(`Generated: ${new Date().toISOString()}\n`);
  mdLines.push("## Feature Support\n");
  mdLines.push(
    "| Test Case | " + packages.map((p) => p.name).join(" | ") + " |"
  );
  mdLines.push("|-----------|" + packages.map(() => ":---:").join("|") + "|");

  // Each test case row
  for (const testCase of readyCases) {
    const consoleRow = [testCase.id.padEnd(idWidth)];
    const mdRow = [testCase.id];

    for (const { results } of allResults) {
      if (!results) {
        consoleRow.push("-".padEnd(libWidth));
        mdRow.push("-");
      } else {
        const result = results.results.find((r) => r.caseId === testCase.id);
        if (!result) {
          consoleRow.push("-".padEnd(libWidth));
          mdRow.push("-");
        } else if (result.passed) {
          consoleRow.push("✅".padEnd(libWidth - 1));
          mdRow.push("✅");
        } else {
          consoleRow.push("❌".padEnd(libWidth - 1));
          mdRow.push("❌");
        }
      }
    }

    consoleLines.push(consoleRow.join(" | "));
    mdLines.push("| " + mdRow.join(" | ") + " |");
  }

  // Totals row
  consoleLines.push(
    headerCols.map((col) => "-".repeat(col.length)).join("-+-")
  );
  const consoleTotals = ["TOTAL".padEnd(idWidth)];
  const mdTotals = ["**TOTAL**"];

  for (const { results, runFailed } of allResults) {
    if (runFailed) {
      consoleTotals.push("RUN FAILED".padEnd(libWidth));
      mdTotals.push("**RUN FAILED**");
    } else if (!results) {
      consoleTotals.push("-".padEnd(libWidth));
      mdTotals.push("-");
    } else {
      const passed = results.results.filter((r) => r.passed).length;
      consoleTotals.push(`${passed}/${readyCases.length}`.padEnd(libWidth));
      mdTotals.push(`**${passed}/${readyCases.length}**`);
    }
  }
  consoleLines.push(consoleTotals.join(" | "));
  mdLines.push("| " + mdTotals.join(" | ") + " |");

  // Markdown legend
  mdLines.push("\n### Legend\n");
  mdLines.push("- ✅ Pass");
  mdLines.push("- ❌ Fail");
  mdLines.push("- `-` Not tested");
  mdLines.push("- `RUN FAILED` Test execution or setup failed; no total is reported");

  return {
    console: consoleLines.join("\n"),
    markdown: mdLines.join("\n"),
  };
}

function parseArgs(argv: string[]): { filterLanguage?: string; network: Network } {
  try {
    const { network, rest } = parseNetworkArgs(argv);
    if (rest.length > 1) throw new Error(`Unexpected arguments: ${rest.join(" ")}`);
    return { filterLanguage: rest[0], network };
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

// Sepolia uses SEPOLIA_RPC_URL when set, so one .env can hold both endpoints
function resolveRpcUrl(network: Network): string {
  const rpcUrl =
    (network === "sepolia" ? process.env.SEPOLIA_RPC_URL : undefined) || process.env.RPC_URL;
  if (!rpcUrl) {
    console.error(
      network === "sepolia"
        ? "SEPOLIA_RPC_URL (or RPC_URL) environment variable is required"
        : "RPC_URL environment variable is required"
    );
    process.exit(1);
  }
  return rpcUrl;
}

async function assertChainId(rpcUrl: string, network: Network) {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
  });
  const { result } = (await response.json()) as { result?: string };
  const chainId = result ? Number(BigInt(result)) : NaN;
  if (chainId !== NETWORK_CHAIN_IDS[network]) {
    console.error(
      `RPC URL for ${network} returned chain ID ${chainId}, expected ${NETWORK_CHAIN_IDS[network]}`
    );
    process.exit(1);
  }
}

// Mainnet keeps the historical results/latest.md; other networks get results/<network>.md
function resultsFileBase(network: Network): string {
  return network === "mainnet" ? "latest" : network;
}

async function main() {
  const { filterLanguage, network } = parseArgs(process.argv.slice(2));

  console.log("ENS Resolution Tests Runner");
  console.log("===========================\n");
  console.log(`Network: ${network}\n`);

  const packages = discoverPackages(filterLanguage);

  if (packages.length === 0) {
    console.log("No packages found to test.");
    if (filterLanguage) {
      console.log(`  Filtered by language: ${filterLanguage}`);
    }
    process.exit(0);
  }

  const rpcUrl = resolveRpcUrl(network);
  await assertChainId(rpcUrl, network);
  const env = { ...process.env, NETWORK: network, RPC_URL: rpcUrl };

  console.log(`Found ${packages.length} package(s) to test:`);
  packages.forEach((p) => console.log(`  - ${p.name} (${p.language})`));

  const results: { pkg: PackageInfo; passed: boolean }[] = [];

  for (const pkg of packages) {
    const passed = runTests(pkg, env);
    results.push({ pkg, passed });
  }

  // Summary — always include every library so filtered runs
  // (e.g. test:python) don't wipe other columns from the table
  console.log(`\n${"=".repeat(60)}`);
  console.log(`FEATURE SUPPORT TABLE (${network})`);
  console.log("=".repeat(60));

  const testCases = loadTestCases();
  const failedPackages = new Set(results.filter((r) => !r.passed).map((r) => r.pkg.name));
  const featureTable = generateFeatureTable(discoverPackages(), testCases, failedPackages, network);

  console.log(featureTable.console);
  console.log("\nLegend: ✅ Pass | ❌ Fail | - Not tested | RUN FAILED: setup or tests failed");

  const resultsFile = `results/${resultsFileBase(network)}.md`;
  const resultsPath = join(ROOT, resultsFile);
  writeFileSync(resultsPath, featureTable.markdown);
  spawnSync("bunx", ["--no-install", "prettier", "--write", resultsPath], {
    cwd: ROOT,
    stdio: "ignore",
  });
  console.log(`\nResults saved to: ${resultsFile}`);

  const failed = results.filter((r) => !r.passed).length;
  process.exit(failed > 0 ? 1 : 0);
}

if (import.meta.main) {
  await main();
}
