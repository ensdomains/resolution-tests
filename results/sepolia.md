# ENS Resolution Test Results

Network: sepolia

Generated: 2026-12-01T22:23:25.062Z

## Feature Support

| Test Case                  | go-ens-v3 | viem-v2 | viem-v3 | eth-zig | go-ens-v4 | nethereum | ethers-v5 | ensjs-v4 | ethers-v6 | web3py  | ensjs-v3 |  alloy  | thirdweb-v5 |
| -------------------------- | :-------: | :-----: | :-----: | :-----: | :-------: | :-------: | :-------: | :------: | :-------: | :-----: | :------: | :-----: | :---------: |
| universal-resolver         |    ❌     |   ✅    |   ✅    |   ✅    |    ✅     |    ✅     |    ❌     |    ✅    |    ✅     |   ✅    |    ❌    |   ✅    |     ✅      |
| forward-base-onchain       |    ❌     |   ✅    |   ✅    |    -    |    ✅     |    ❌     |    ❌     |    ✅    |    ✅     |   ✅    |    ✅    |   ✅    |      -      |
| forward-text-onchain       |    ❌     |   ✅    |   ✅    |   ✅    |    ✅     |    ✅     |    ❌     |    ✅    |    ✅     |   ✅    |    ✅    |   ✅    |     ✅      |
| forward-contenthash        |    ❌     |    -    |    -    |   ✅    |    ✅     |    ✅     |    ❌     |    ✅    |    ✅     |    -    |    ✅    |    -    |      -      |
| reverse-universal-resolver |    ❌     |   ✅    |   ✅    |   ✅    |    ✅     |    ✅     |    ❌     |    ✅    |    ✅     |   ✅    |    ❌    |   ✅    |     ✅      |
| **TOTAL**                  |  **0/5**  | **4/5** | **4/5** | **4/5** |  **5/5**  |  **4/5**  |  **0/5**  | **5/5**  |  **5/5**  | **4/5** | **3/5**  | **4/5** |   **3/5**   |

### Legend

- ✅ Pass
- ❌ Fail
- `-` Not tested
- `RUN FAILED` Test execution or setup failed; no total is reported
