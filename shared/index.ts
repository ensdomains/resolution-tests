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

// The network under test, from the NETWORK env var (default "mainnet")
export function getNetwork(): Network {
  const network = (process.env.NETWORK ?? "mainnet").toLowerCase();
  if (!(network in NETWORK_CHAIN_IDS)) {
    throw new Error(
      `Unsupported NETWORK "${network}" (expected ${Object.keys(NETWORK_CHAIN_IDS).join(" or ")})`
    );
  }
  return network as Network;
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
