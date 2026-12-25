export interface TestCaseInput {
  name?: string;
  address?: string;
  chainId?: number;
}

export interface TestCaseExpected {
  address?: string;
  name?: string;
  value?: string;
}

export interface TestCase {
  id: string;
  category: string;
  description: string;
  status: string;
  // Networks where this case is treated as "pending-setup" even though `status` is "ready"
  // (e.g. names that only exist on mainnet).
  pendingSetupOn?: Network[];
  input: TestCaseInput;
  expected: TestCaseExpected;
  method: string;
  params: Record<string, unknown>;
}

export interface TestResult {
  caseId: string;
  passed: boolean;
  actual: string | null;
  error: string | null;
  durationMs: number;
}

export interface LibraryResults {
  timestamp: string;
  // Network the results were produced on; stamped by the runner (missing = "mainnet")
  network?: Network;
  results: TestResult[];
}

// Networks the suite can run against. Selected with the NETWORK env var (default "mainnet").
export type Network = "mainnet" | "sepolia";
