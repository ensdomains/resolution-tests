# ENS Resolution Test Results

Network: mainnet

Generated: 2026-12-02T00:49:55.689Z

## Feature Support

| Test Case                  | go-ens-v3 | viem-v2  | viem-v3  | eth-zig  | go-ens-v4 | nethereum | ethers-v5 | ensjs-v4 | ethers-v6 |  web3py  | ensjs-v3 |  alloy   | thirdweb-v5 |
| -------------------------- | :-------: | :------: | :------: | :------: | :-------: | :-------: | :-------: | :------: | :-------: | :------: | :------: | :------: | :---------: |
| universal-resolver         |    ❌     |    ✅    |    ✅    |    ✅    |    ✅     |    ✅     |    ❌     |    ✅    |    ✅     |    ✅    |    ❌    |    ✅    |     ✅      |
| forward-base-onchain       |    ❌     |    ✅    |    ✅    |    -     |    ✅     |    ❌     |    ❌     |    ✅    |    ✅     |    ✅    |    ✅    |    ✅    |      -      |
| forward-wildcard           |    ❌     |    ✅    |    ✅    |    ✅    |    ✅     |    ✅     |    ✅     |    ✅    |    ✅     |    ✅    |    ✅    |    ✅    |     ✅      |
| forward-eth-offchain       |    ❌     |    ✅    |    ✅    |    ❌    |    ✅     |    ✅     |    ✅     |    ✅    |    ✅     |    ✅    |    ✅    |    ✅    |     ❌      |
| forward-text-onchain       |    ❌     |    ✅    |    ✅    |    ✅    |    ✅     |    ✅     |    ❌     |    ✅    |    ✅     |    ✅    |    ✅    |    ✅    |     ✅      |
| forward-text-offchain      |    ❌     |    ✅    |    ✅    |    ❌    |    ✅     |    ✅     |    ✅     |    ✅    |    ✅     |    ✅    |    ✅    |    ✅    |     ❌      |
| forward-contenthash        |    ❌     |    -     |    -     |    ✅    |    ✅     |    ✅     |    ❌     |    ✅    |    ✅     |    -     |    ✅    |    -     |      -      |
| reverse-universal-resolver |    ❌     |    ✅    |    ✅    |    ✅    |    ✅     |    ✅     |    ❌     |    ✅    |    ✅     |    ✅    |    ❌    |    ✅    |     ✅      |
| reverse-eth                |    ✅     |    ✅    |    ✅    |    ✅    |    ✅     |    ✅     |    ✅     |    ✅    |    ✅     |    ✅    |    ✅    |    ✅    |     ✅      |
| reverse-l2                 |     -     |    ❌    |    ❌    |    -     |    ❌     |    ❌     |     -     |    ❌    |     -     |    -     |    -     |    -     |      -      |
| forward-dns-offchain       |    ❌     |    ❌    |    ❌    |    ❌    |    ❌     |    ❌     |    ❌     |    ❌    |    ❌     |    ❌    |    ❌    |    ❌    |     ❌      |
| **TOTAL**                  | **1/11**  | **8/11** | **8/11** | **6/11** | **9/11**  | **8/11**  | **4/11**  | **9/11** | **9/11**  | **8/11** | **7/11** | **8/11** |  **5/11**   |

### Legend

- ✅ Pass
- ❌ Fail
- `-` Not tested
- `RUN FAILED` Test execution or setup failed; no total is reported
