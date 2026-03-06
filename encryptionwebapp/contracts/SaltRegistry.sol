// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/// @title Simple salt registry for Web3 File Locker
/// @notice Records a 16‑byte salt with an event; anyone can query history
contract SaltRegistry {
    event SaltRecorded(address indexed user, bytes16 salt, uint256 timestamp);

    /// @notice record a salt for the sender
    /// @param salt sixteen byte value to store
    function recordSalt(bytes16 salt) external {
        emit SaltRecorded(msg.sender, salt, block.timestamp);
    }
}
