//SPDX-License-Identifier: Unlicense
pragma solidity ^0.8.0;

interface IERC721 {
    function transferFrom(
        address _from,
        address _to,
        uint256 _id
    ) external;
}

contract ComputeEscrow {
	
	event LeaseStarted(uint256 nftID, address buyer);
	
	address public doraemon;
	address payable public nobita;

	address public nftAddress;



modifier onlyBuyer(uint256 _nftID){
	require(msg.sender == buyer[_nftID],"Only Buyer can call this method");

	_;

}


modifier onlySeller(){
	require(msg.sender==doraemon,"Only Seller can call this method");
	_;


}


mapping(uint256=>bool) public isListed;
mapping(uint256=>uint256) public purchasePrice;
mapping(uint256=>address) public buyer;


mapping(uint256 => uint256) public leaseStart;
mapping(uint256 => uint256) public leaseDuration;


constructor(address _nftAddress , address payable _doraemon){

		nftAddress=_nftAddress;
doraemon=_doraemon;

}

	//################ FUNCTIONS 



	//######################### LISTING THE PRODUCT
	function list(uint256 _nftID,uint256 _purchasePrice) public payable onlySeller{
	
	IERC721(nftAddress).transferFrom(
		msg.sender,
		address(this),
		_nftID
	);

	isListed[_nftID]=true;
	purchasePrice[_nftID]=_purchasePrice;
	//transfered the ownership from owner to escrow address
	
	

	}

	//########################## DEPOSIT MONEY - BUYERS GIVES MONEY TO ESCROW

	
	//accept eth 
	receive() external payable{}

	function getBalance() public view returns (uint256){


		return address(this).balance;



	}



function startLease(uint256 _nftID, uint256 _duration) public payable {
 require(_duration > 0, "Invalid duration");
	require(isListed[_nftID], "Not listed");

    require(msg.value == purchasePrice[_nftID], "Wrong amount");

    buyer[_nftID] = msg.sender;
    leaseStart[_nftID] = block.timestamp;
    leaseDuration[_nftID] = _duration;
IERC721(nftAddress).transferFrom(address(this), buyer[_nftID], _nftID);

    isListed[_nftID] = false;

    emit LeaseStarted(_nftID, msg.sender);

}

function releasePayment(uint256 _nftID) public{
require(leaseStart[_nftID] != 0, "No active lease");
require(leaseDuration[_nftID] > 0, "Invalid duration");


require(
    msg.sender == doraemon || msg.sender == buyer[_nftID],
    "Not authorized"
);

   require(
        block.timestamp >= leaseStart[_nftID] + leaseDuration[_nftID],
        "Lease not finished"
    );

      uint256 amount = purchasePrice[_nftID];
    purchasePrice[_nftID] = 0;

    
    (bool success, ) = doraemon.call{ value: amount }("");
    require(success);

   
  }
  function returnNFT(uint256 _nftID) public onlyBuyer(_nftID) {
    require(
        block.timestamp >= leaseStart[_nftID] + leaseDuration[_nftID],
        "Lease not finished"
    );

    IERC721(nftAddress).transferFrom(
        buyer[_nftID],
        address(this),
        _nftID
    );
}





}
