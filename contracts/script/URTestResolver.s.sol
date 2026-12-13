// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import {Script} from "forge-std/Script.sol";
import {URTestResolver} from "../src/URTestResolver.sol";

// The December Sepolia mirror changes the CREATE2 address. Keep the existing mainnet deployment.
//
// source .env
// forge script contracts/script/URTestResolver.s.sol:ResolverScript --rpc-url http://localhost:8545 --broadcast --unlocked --sender ${DEPLOYER_ADDRESS}
//
// forge verify-contract --chain <chain> --etherscan-api-key "${ETHERSCAN_API_KEY}" --watch <contract-address> \
//   --constructor-args $(cast abi-encode "constructor(address[])" "[0x394D8EB4a4fDF599384DeAb25F31d111d755c398,0x551480F1492C616526BaDad2C84AE3E13524C9f6]") \
//   contracts/src/URTestResolver.sol:URTestResolver
contract ResolverScript is Script {
    URTestResolver public resolver;

    /// @dev `ENSV1Resolver` from ensdomains/contracts-v2 `contracts/deployments/{mainnet,sepolia}/ENSV1Resolver.json`: the mirror
    /// resolver that `UniversalResolverV2` delegates unmigrated v1 names (including `addr.reverse`) to. Both are
    /// included in the constructor for the new Sepolia deployment.
    address constant ENS_V1_RESOLVER_MAINNET = 0x394D8EB4a4fDF599384DeAb25F31d111d755c398;
    address constant ENS_V1_RESOLVER_SEPOLIA = 0x551480F1492C616526BaDad2C84AE3E13524C9f6;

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
