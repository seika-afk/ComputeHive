// SPDX-License-Identifier: Unlicense
pragma solidity ^0.8.0;

interface IERC721 {
    function transferFrom(address _from, address _to, uint256 _id) external;
}

contract ComputeEscrow {

    event LeaseStarted(uint256 nftID, address buyer);

    address public doraemon; // seller
    address payable public nobita; 
    address public nftAddress;

    modifier onlyBuyer(uint256 _nftID){
        require(msg.sender == buyer[_nftID], "Only Buyer can call this method");
        _;
    }

    modifier onlySeller(){
        require(msg.sender == doraemon, "Only Seller can call this method");
        _;
    }

    mapping(uint256 => bool) public isListed;
    mapping(uint256 => uint256) public purchasePrice;
    mapping(uint256 => address) public buyer;
    mapping(uint256 => uint256) public leaseStart;
    mapping(uint256 => uint256) public leaseDuration;
    mapping(uint256 => string) public nftRAM; 
    mapping(uint256 => string) public nftName; 
    mapping(uint256 => string) public nftDescription; 

    constructor(address _nftAddress,  address _doraemon) {
        nftAddress = _nftAddress;

        doraemon = _doraemon;
    }

    // ############### LIST NFT
    function list(
        uint256 _nftID,
        uint256 _purchasePrice,
        string memory _ram,
        string memory _name,
        string memory _description
    ) public onlySeller {
        IERC721(nftAddress).transferFrom(msg.sender, address(this), _nftID);

        isListed[_nftID] = true;
        purchasePrice[_nftID] = _purchasePrice;

        nftRAM[_nftID] = _ram;
        nftName[_nftID] = _name;
        nftDescription[_nftID] = _description;
    }

    // ############### BUYER STARTS LEASE
    function startLease(uint256 _nftID, uint256 _duration) public payable {
        require(_duration > 0, "Invalid duration");
        require(isListed[_nftID], "NFT not listed");
        require(msg.value == purchasePrice[_nftID], "Incorrect amount sent");

        buyer[_nftID] = msg.sender;
        leaseStart[_nftID] = block.timestamp;
        leaseDuration[_nftID] = _duration;

        IERC721(nftAddress).transferFrom(address(this), msg.sender, _nftID);

        isListed[_nftID] = false;

        emit LeaseStarted(_nftID, msg.sender);
    }

    // ############### RELEASE PAYMENT TO SELLER
    function releasePayment(uint256 _nftID) public {
        require(leaseStart[_nftID] != 0, "No active lease");
        require(leaseDuration[_nftID] > 0, "Invalid duration");
        require(msg.sender == doraemon || msg.sender == buyer[_nftID], "Not authorized");
        require(block.timestamp >= leaseStart[_nftID] + leaseDuration[_nftID], "Lease not finished");

        uint256 amount = purchasePrice[_nftID];
        purchasePrice[_nftID] = 0;

        (bool success, ) = nobita.call{ value: amount }("");
        require(success);
    }

    // ############### RETURN NFT
    function returnNFT(uint256 _nftID) public onlyBuyer(_nftID) {
        require(block.timestamp >= leaseStart[_nftID] + leaseDuration[_nftID], "Lease not finished");
        IERC721(nftAddress).transferFrom(msg.sender, address(this), _nftID);
    }

    // ############### GET BALANCE
    receive() external payable {}
    function getBalance() public view returns (uint256) {
        return address(this).balance;
    }
}

