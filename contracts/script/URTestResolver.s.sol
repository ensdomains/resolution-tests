// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Script} from "forge-std/Script.sol";
import {URTestResolver} from "../src/URTestResolver.sol";

// Deploys through the deterministic CREATE2 deployer (0x4e59…956C) with salt 0. The constructor args are the same on
// every chain, so the resolver lands at the same address on mainnet and Sepolia.
//
// source .env
// forge script contracts/script/URTestResolver.s.sol:ResolverScript --rpc-url "$RPC_URL" --broadcast --private-key "$PRIVATE_KEY"
//
// forge verify-contract --chain <chain> --etherscan-api-key "${ETHERSCAN_API_KEY}" --watch <contract-address> \
//   --constructor-args $(cast abi-encode "constructor(address[])" "[0x394D8EB4a4fDF599384DeAb25F31d111d755c398,0x322B7581cA210a69c6D0e0D7c88a7688D2789Cb0]") \
//   contracts/src/URTestResolver.sol:URTestResolver
contract ResolverScript is Script {
    URTestResolver public resolver;

    /// @dev `ENSV1Resolver` from ensdomains/contracts-v2 `deployments/{mainnet,sepolia}/ENSV1Resolver.json`: the mirror
    /// resolver that `UniversalResolverV2` delegates unmigrated v1 names (including `addr.reverse`) to. Both are
    /// trusted on both chains; each address has no code on the other chain.
    address constant ENS_V1_RESOLVER_MAINNET = 0x394D8EB4a4fDF599384DeAb25F31d111d755c398;
    address constant ENS_V1_RESOLVER_SEPOLIA = 0x322B7581cA210a69c6D0e0D7c88a7688D2789Cb0;

    function setUp() public {}

    function trustedSenders() public pure returns (address[] memory trusted) {
        trusted = new address[](2);
        trusted[0] = ENS_V1_RESOLVER_MAINNET;
        trusted[1] = ENS_V1_RESOLVER_SEPOLIA;
    }

    function run() public {
        vm.startBroadcast();

        resolver = new URTestResolver{salt: 0}(trustedSenders());

        vm.stopBroadcast();
    }
}
