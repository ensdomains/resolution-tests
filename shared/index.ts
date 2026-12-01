export * from "./types";

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { Network, TestCase } from "./types";

const __dirname = dirname(fileURLToPath(import.meta.url));

export const NETWORK_CHAIN_IDS: Record<Network, number> = {
  mainnet: 1,
  sepolia: 11155111,
};

export function isNetwork(value: string): value is Network {
  return Object.hasOwn(NETWORK_CHAIN_IDS, value);
}

function toNetwork(value: string): Network {
  const network = value.toLowerCase();
  if (!isNetwork(network)) {
    throw new Error(
      `Unsupported network "${value}" (expected ${Object.keys(NETWORK_CHAIN_IDS).join(" or ")})`
    );
  }
  return network;
}

// The network under test, from the NETWORK env var (default "mainnet")
export function getNetwork(): Network {
  return toNetwork(process.env.NETWORK || "mainnet");
}

// Parse `--network <name>` / `--network=<name>` (falling back to NETWORK); other args are returned as-is
export function parseNetworkArgs(argv: string[]): { network: Network; rest: string[] } {
  let value = process.env.NETWORK || "mainnet";
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--network") {
      value = argv[++i] ?? "";
    } else if (arg.startsWith("--network=")) {
      value = arg.slice("--network=".length);
    } else {
      rest.push(arg);
    }
  }
  return { network: toNetwork(value), rest };
}

// Network a package's results.json was produced on (files written before stamping count as mainnet)
export function getResultsNetwork(results: { network?: string }): string {
  return results.network ?? "mainnet";
}

// Load test cases from the root test-cases.json
export function loadTestCases(): TestCase[] {
  const testCasesPath = join(__dirname, "../test-cases.json");
  return JSON.parse(readFileSync(testCasesPath, "utf-8"));
}

// Status of a test case on a network: "pending-setup" when listed in `pendingSetupOn`
export function getCaseStatus(testCase: TestCase, network: Network = getNetwork()): string {
  return testCase.pendingSetupOn?.includes(network) ? "pending-setup" : testCase.status;
}

// Get only test cases that are "ready" on the network under test
export function getReadyTestCases(network: Network = getNetwork()) {
  return loadTestCases().filter((c) => getCaseStatus(c, network) === "ready");
}

// Filter test cases by category, optionally excluding unsupported methods
export function getTestCasesByCategory(
  category: string,
  unsupportedMethods?: string[]
): TestCase[] {
  return getReadyTestCases().filter(
    (c) =>
      c.category === category &&
      (!unsupportedMethods || !unsupportedMethods.includes(c.method))
  );
}
