require('dotenv').config();
const axios = require('axios');
const fs = require('fs');
const hre = require("hardhat");
const { ethers } = hre;

const tokens = (n) => ethers.utils.parseEther(n.toString());



//just the same function from the test 
async function uploadJSON(new_metadata) {
    let metadata = {};
    const filePath = './metadata.json';
    
    if (fs.existsSync(filePath)) {
        metadata = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
    
    metadata.name = new_metadata.name;
    metadata.description = new_metadata.description;
    metadata.duration= new_metadata.duration;
    metadata.ram=new_metadata.ram;

    const data = JSON.stringify({
        pinataContent: metadata,
        pinataMetadata: {
            name: 'metadata.json'
        }
    });
    
    const config = {
        method: 'post',
        url: 'https://api.pinata.cloud/pinning/pinJSONToIPFS',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.PINATA_JWT}`
        },
        data: data
    };

    const res = await axios(config);
    return `ipfs://${res.data.IpfsHash}`;
}

async function main() {
    const [nobita, doraemon] = await ethers.getSigners();
    const computePower = await ethers.getContractFactory('Compute_Power');
    const comp = await computePower.deploy();
    await comp.deployed();
    
    // Mint NFT
    console.log("Minting NFT...");


let meta_data={

	"name":"vyomPC",
	"description":"A good spec'd pc",
	"duration":60,
	"ram":"3gb"
}
    const link = uploadJSON(meta_data)

		//"ipfs://QmfEswtHxxTwyfPjnmP1DorFZZUPPHUEMwNpXZ2DDHCZRN";
    const tx = await comp.connect(doraemon).mint(link);
    await tx.wait();
    
    const Escrow = await ethers.getContractFactory('ComputeEscrow');
    const escrow = await Escrow.deploy(
        comp.address,
        doraemon.address
    );
    await escrow.deployed();
    
    // Approve escrow
    let transaction = await comp.connect(doraemon).approve(escrow.address, 1);
    await transaction.wait();
    
    // List NFT
    console.log("Listing NFT on escrow...");
    transaction = await escrow.connect(doraemon).list(1, tokens(10));
    await transaction.wait();
    console.log("NFT listed for 10 ETH");
    
console.log("LISTING THE ADDRESSES FOR THE DEBUGGING LATER AHHHH")

    console.log("\n=== Deployment Complete ===");
    console.log("Compute_Power:", comp.address);
    console.log("ComputeEscrow:", escrow.address);
	 console.log("Doraemon :", doraemon.address)
	 console.log("nobita:", nobita.address)
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
