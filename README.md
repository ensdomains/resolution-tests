# ENS Resolution Tests

> [!WARNING]
> This repository is not yet ready for use. It is a work in progress.

This repository provides a stable, reproducible set of test cases for validating ENS resolution implementations. Library maintainers and integrators can use these tests to ensure their ENS support is complete and correct.

> **Note:** These resolution tests are specifically for testing usage of the Universal Resolver for ENS V2 readiness.

## Test Cases

See [test-cases.json](test-cases.json) for full details and expected values. It tests various resolution scenarios including:

- Forward onchain resolution (address, text, contenthash)
- Forward offchain resolution (CCIP-Read)
- Reverse resolution (L1 and L2)
- Support for all valid name types (.eth, DNS, Unicode, etc.)

## Library Coverage

Any library and app can use the above tests. For organization, we also run the tests and report coverage for the following libraries.

### TypeScript

- [x] `viem` v2.x
- [x] `viem` v3.x
- [x] `ethers` v6.x
- [x] `ethers` v5.x
- [x] `@ensdomains/ensjs` v4.x
- [x] `@ensdomains/ensjs` v3.x
- [x] `thirdweb` v5.x

### Python

- [x] `web3.py`

### Rust

- [x] `alloy`

### Go

- [x] `go-ens` v4.x
- [x] `go-ens` v3.x

### Zig

- [x] `eth.zig`

### C#

- [x] `Nethereum`

### Outside Current Coverage

The following libraries and versions are not currently covered by this suite:

- `viem` v1.x
- `web3.js`
- `ens-py`
- `ethers-rs`

## Deployments

Custom resolvers are deployed to test specific resolution scenarios.

| URTestResolver deployment | Address |
| --- | --- |
| Mainnet and original Sepolia | `0x2Bb00420fc75aDf5A68F3d657348e01bA2fc708e` |
| December Sepolia replacement (predicted CREATE2 address) | `0x37a115FEDCCda1cA9534857eC68981f8BE659D04` |

### `URTestResolver` under ENSv2

The resolver only advertises `resolve()` (and therefore the "good" answers) to callers on the canonical Universal
Resolver path. Under ENSv2 that path has two shapes:

- names in the v2 registries (`integration-tests.eth` and its subnames on mainnet, since its migration) are called by
  the Universal Resolver directly;
- names still in the v1 registry, including every `addr.reverse` node, are delegated to `ENSV1Resolver`, which is the
  `msg.sender` the test resolver sees.

The constructor fixes the trusted mirror addresses at deployment. The [December Sepolia deployment](https://github.com/ensdomains/contracts-v2/pull/511)
replaced `0x322B…9Cb0` with `0x5514…C9f6`. The updated constructor arguments change the CREATE2 address.
Keep the existing mainnet deployment, which already trusts the mainnet mirror (`0x394D…c398`).

On Sepolia, deploy the replacement and point both the reverse node and `ur.integration-tests.eth` to it.
For forward verification, `ur-reverse.integration-tests.eth` must resolve to `0x3AF5CFc7C7f29Da9d7758339b8eaB6a78550Cbed`.

```bash
# Sign in the browser: run https://github.com/gskril/browser-rpc (or Foundry's browser wallet) on localhost:8545
source .env
# 1. Deploy on Sepolia with any funded account. Connect the browser wallet to Sepolia.
RESOLVER=0x37a115FEDCCda1cA9534857eC68981f8BE659D04
forge script contracts/script/URTestResolver.s.sol:ResolverScript --rpc-url http://localhost:8545 --broadcast --unlocked --sender ${DEPLOYER_ADDRESS}

# 2. the reverse case: <0x3AF5…Cbed>.addr.reverse is a v1 node owned by the EOA 0x3AF5…Cbed itself
cast send --rpc-url http://localhost:8545 --unlocked --from 0x3AF5CFc7C7f29Da9d7758339b8eaB6a78550Cbed 0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e \
  'setResolver(bytes32,address)' $(cast namehash 3af5cfc7c7f29da9d7758339b8eab6a78550cbed.addr.reverse) "$RESOLVER"
```

`ur.integration-tests.eth` is a v2 subname, so its resolver is changed in the parent's v2 subregistry by the name
owner (on mainnet, the Safe `0xeE9e…252E`), not in the v1 registry:

```bash
# Set SUBREGISTRY from `ens whois ur.integration-tests.eth` on Sepolia.
# On mainnet the subregistry is 0x2A74935E26bF2a46805b2417E27688B77623Dd4b.
TOKEN_ID=$(cast call $SUBREGISTRY 'findTokenId(string)(uint256)' ur --rpc-url "$SEPOLIA_RPC_URL" | awk '{print $1}')
cast calldata 'setResolver(uint256,address)' $TOKEN_ID "$RESOLVER" # submit from the owner
```

On mainnet the old build still answers correctly for this name because the v2 Universal Resolver calls it directly, so
this switch is for parity with Sepolia, not a fix.

Expected afterwards: `ur.integration-tests.eth` → `0x2222…` through the Universal Resolver, `0x1111…` through older UR
deployments or a direct `addr()` call; `reverse(0x3AF5…Cbed)` → `ur-reverse.integration-tests.eth`.

## Local Development

```bash
# Clone the repo
git clone https://github.com/ensdomains/resolution-tests.git
cd resolution-tests

# Copy env and set RPC URL
cp .env.example .env
# Edit .env and set RPC_URL

# Install all dependencies (workspace)
bun install

# Run all tests
bun run test

# Run tests for specific language
bun run test:typescript
bun run test:csharp

# Run against Sepolia (uses SEPOLIA_RPC_URL, falling back to RPC_URL)
bun run test:sepolia
bun run test typescript --network sepolia
```

After tests complete, a feature support table is displayed showing pass/fail status for each test case across all libraries. Results are automatically saved to `results/latest.md` (mainnet) or `results/sepolia.md` (Sepolia).

### Networks

The suite runs against mainnet by default and against Sepolia with `--network sepolia` (or `NETWORK=sepolia`). The runner checks that the RPC URL's chain ID matches the network and passes `NETWORK` to every package.

`integration-tests.eth` and its subnames are set up the same way on both networks (same records and ENSv2 layout), so those cases share one definition. Cases that rely on names outside `integration-tests.eth` list the networks where they are not set up yet in `pendingSetupOn`; on those networks they are treated as `pending-setup` and skipped:

```json
{ "id": "forward-wildcard", "status": "ready", "pendingSetupOn": ["sepolia"], ... }
```

### Adding a New TypeScript Library

1. Create a new directory: `packages/{library-version}/`
2. Add a `package.json` (will be auto-discovered by bun workspaces)
3. Import shared types and helpers:
   ```typescript
   import { getTestCasesByCategory, type TestResult } from "../../../shared";
   ```
4. Output results to `results.json` in the package directory
5. Run `bun install` from root to link the new package

### Results Format

Each library must output a `results.json` file:

```json
{
  "library": "viem",
  "version": "2.21.0",
  "language": "typescript",
  "timestamp": "2025-01-16T12:00:00Z",
  "results": [
    {
      "caseId": "forward-eth-onchain",
      "passed": true,
      "actual": "0xeE9eeaAB0Bb7D9B969D701f6f8212609EDeA252E",
      "error": null,
      "durationMs": 150
    }
  ]
}
```

## Operational Notes

- Test names use various `.eth` names owned by ENS DevRel team or known stable names
- The DevRel team Safe (`devrel.enslabs.eth`) has `coldwallet.ens.eth` as a recoverer
- Test data is designed to remain stable over time
