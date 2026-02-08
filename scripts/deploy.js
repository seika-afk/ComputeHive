require('dotenv').config();
const axios = require('axios');
const fs = require('fs');
const hre = require("hardhat");
const { ethers } = hre;

const tokens = (n) => ethers.utils.parseEther(n.toString());

async function uploadJSON(new_metadata, index = 0) {
    let metadata = {};
    const filePath = `./metadata_${index}.json`;
    
    if (fs.existsSync(filePath)) {
        metadata = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
    
    metadata.name = new_metadata.name;
    metadata.description = new_metadata.description;
    metadata.duration = new_metadata.duration;
    metadata.ram = new_metadata.ram;

    const data = JSON.stringify({
        pinataContent: metadata,
        pinataMetadata: { name: `metadata_${index}.json` }
    });
    
    const config = {
        method: 'post',
        url: 'https://api.pinata.cloud/pinning/pinJSONToIPFS',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${process.env.PINATA_JWT}`
        },
        data
    };

    const res = await axios(config);
    return `ipfs://${res.data.IpfsHash}`;
}

async function main() {
    const [nobita, doraemon] = await ethers.getSigners();
    const computePower = await ethers.getContractFactory('Compute_Power');
    const comp = await computePower.deploy();
    await comp.deployed();

    const Escrow = await ethers.getContractFactory('ComputeEscrow');
    const escrow = await Escrow.deploy(comp.address, doraemon.address);
    await escrow.deployed();

    console.log("Compute_Power deployed to:", comp.address);
    console.log("ComputeEscrow deployed to:", escrow.address);

    const nftSpecs = [
        { name: "gaganPC_1", description: "A good spec'd PC", duration: 60, ram: "8GB", price: 5 },
        { name: "vyomPC_1", description: "High-end workstation", duration: 45, ram: "16GB", price: 10 }
    ];

    for (let i = 0; i < nftSpecs.length; i++) {
        const meta = nftSpecs[i];
        const link = await uploadJSON(meta, i + 1);
        const tx = await comp.connect(doraemon).mint(link);
        await tx.wait();

        const tokenId = i + 1;
        await comp.connect(doraemon).approve(escrow.address, tokenId);

        await escrow.connect(doraemon).list(
            tokenId,
            tokens(meta.price),
            meta.ram,
            meta.name,
            meta.description
        );

        console.log(`NFT #${tokenId} minted, approved, and listed for ${meta.price} ETH`);
    }

    console.log("\n=== Deployment Complete ===");
    console.log("Doraemon:", doraemon.address);
    console.log("Nobita:", nobita.address);
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

