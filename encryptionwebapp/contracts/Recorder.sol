// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

// Minimal contract to log arbitrary encrypted payloads as events.
// Deploy once to Sonic (or any EVM chain) from Remix; transaction cost
// is proportional to the size of the logged blob. No storage is used.
contract Recorder {
    event EncryptedLogged(address indexed user, bytes blob);

    /// @notice emit the provided blob. can be up to a few kilobytes;
    /// emit cost is about 8-20 gas per byte. keep payloads small.
    function record(bytes calldata blob) external {
        emit EncryptedLogged(msg.sender, blob);
    }
}
