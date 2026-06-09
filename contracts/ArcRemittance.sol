// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
// Remittance: sender locks USDC with a secret claim code hash + optional named recipient. Claimer redeems.
contract ArcRemittance {
    struct Transfer_ { address sender; address recipient; uint256 amount; bytes32 codeHash; string memo; bool claimed; bool refunded; uint256 expiry; uint256 createdAt; }
    Transfer_[] public transfers;
    mapping(address => uint256[]) public sent;
    event Sent(uint256 indexed id, address sender, uint256 amount);
    event Claimed(uint256 indexed id, address recipient, uint256 amount);
    event Refunded(uint256 indexed id);
    function send(address recipient, bytes32 codeHash, string calldata memo, uint256 expiryDays) external payable {
        require(msg.value > 0, "Amount required");
        transfers.push(Transfer_(msg.sender, recipient, msg.value, codeHash, memo, false, false, block.timestamp + expiryDays*1 days, block.timestamp));
        sent[msg.sender].push(transfers.length-1);
        emit Sent(transfers.length-1, msg.sender, msg.value);
    }
    function claim(uint256 id, string calldata code) external {
        Transfer_ storage t = transfers[id];
        require(!t.claimed && !t.refunded, "Unavailable");
        require(keccak256(abi.encodePacked(code)) == t.codeHash, "Wrong code");
        require(t.recipient == address(0) || t.recipient == msg.sender, "Not recipient");
        t.claimed = true;
        (bool ok,) = payable(msg.sender).call{value: t.amount}(""); require(ok,"f");
        emit Claimed(id, msg.sender, t.amount);
    }
    function refund(uint256 id) external {
        Transfer_ storage t = transfers[id];
        require(msg.sender == t.sender && !t.claimed && !t.refunded && block.timestamp >= t.expiry, "Cannot refund");
        t.refunded = true;
        (bool ok,) = payable(t.sender).call{value: t.amount}(""); require(ok,"f");
        emit Refunded(id);
    }
    function getTransfer(uint256 id) external view returns (Transfer_ memory) { return transfers[id]; }
    function getSent(address u) external view returns (uint256[] memory) { return sent[u]; }
    function totalTransfers() external view returns (uint256) { return transfers.length; }
}