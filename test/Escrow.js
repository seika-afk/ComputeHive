require('dotenv').config();
const { expect } = require('chai');
const { ethers } = require('hardhat');
const axios = require('axios');
const fs = require('fs');

const tokens = (n) => {
    return ethers.utils.parseUnits(n.toString(), 'ether')
}

async function uploadJSON(new_metadata) {
    let metadata = {};
    const filePath = './metadata.json';
    
    if (fs.existsSync(filePath)) {
        metadata = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
    
    metadata.name = new_metadata.name;
    metadata.description = new_metadata.description;
    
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

describe('Compute Escrow', () => {
    let doraemon, nobita;
    let escrow, transaction, comp;
    
    beforeEach(async () => {
        [nobita, doraemon] = await ethers.getSigners();
        
        const computePower = await ethers.getContractFactory('Compute_Power');
        comp = await computePower.deploy();
        await comp.deployed();
        
        let meta_data = {
            "name": "demo1",
            "description": "uhhh description"
        }
        
        let ip = await uploadJSON(meta_data);
        
        let transaction = await comp.connect(doraemon).mint(ip);
        await transaction.wait();
        
        const Escrow = await ethers.getContractFactory('ComputeEscrow');
        escrow = await Escrow.deploy(
            comp.address,
            doraemon.address,
        );
        
        await escrow.deployed();
        
        transaction = await comp.connect(doraemon).approve(escrow.address, 1);
        await transaction.wait();
        
        transaction = await escrow.connect(doraemon).list(1, tokens(10));
        await transaction.wait();
    });
    
    describe('DEPLOYMENT', () => {
        it('Returns NFT Address', async () => {
            let result = await escrow.nftAddress();
            expect(result).to.equal(comp.address);
        });
        
        it('Returns Doraemon', async () => {
            result = await escrow.doraemon();
            expect(result).to.be.equal(doraemon.address);
        });
    });
    
    describe('Listing', () => {
        it('Listed cpu', async () => {
            const result = await escrow.isListed(1);
            expect(result).to.equal(true);
        });

        it('updates ownership', async () => {
            expect(await comp.ownerOf(1)).to.be.equal(escrow.address);
        });

        it('Returns purchasePrice', async () => {
            const result = await escrow.purchasePrice(1);
            expect(result).to.be.equal(tokens(10));
        });
    });

    describe('Lease', () => {
        it('Buyer can start lease by paying exact amount', async () => {
            // Start lease once
            await escrow.connect(nobita).startLease(1, 3600, { value: tokens(10) });

            // Check ownership transferred to buyer
            expect(await comp.ownerOf(1)).to.equal(nobita.address);
            expect(await escrow.isListed(1)).to.equal(false);
            expect(await escrow.buyer(1)).to.equal(nobita.address);

            // Check lease start time is set
            const leaseStart = await escrow.leaseStart(1);
            expect(leaseStart.toNumber()).to.be.greaterThan(0);
        });

        it('Fails if wrong amount sent', async () => {
            await expect(
                escrow.connect(nobita).startLease(1, 3600, { value: tokens(5) })
            ).to.be.revertedWith("Wrong amount");
        });
    });

    describe('Escrow Payments', () => {
        beforeEach(async () => {
            await escrow.connect(nobita).startLease(1, 3600, { value: tokens(10) });
        });

        it('Can get escrow balance', async () => {
            expect(await escrow.getBalance()).to.equal(tokens(10));
        });

        it('Cannot release payment before lease ends', async () => {
            await expect(
                escrow.releasePayment(1)
            ).to.be.revertedWith("Lease not finished");
        });

        it('Can release payment after lease ends', async () => {
            await ethers.provider.send('evm_increaseTime', [3600]);
            await ethers.provider.send('evm_mine');

            const sellerBalanceBefore = await ethers.provider.getBalance(doraemon.address);

            await escrow.releasePayment(1);

            const sellerBalanceAfter = await ethers.provider.getBalance(doraemon.address);
            expect(sellerBalanceAfter.sub(sellerBalanceBefore)).to.equal(tokens(10));
        });
    });

    describe('Return NFT', () => {
        beforeEach(async () => {
            await escrow.connect(nobita).startLease(1, 3600, { value: tokens(10) });
            await comp.connect(nobita).approve(escrow.address, 1);
            await ethers.provider.send('evm_increaseTime', [3600]);
            await ethers.provider.send('evm_mine');
        });

        it('Buyer can return NFT after lease', async () => {
            await escrow.connect(nobita).returnNFT(1);
            expect(await comp.ownerOf(1)).to.equal(escrow.address);
        });

        it('Non-buyer cannot return NFT', async () => {
            await expect(
                escrow.connect(doraemon).returnNFT(1)
            ).to.be.revertedWith("Only Buyer can call this method");
        });


          });


	describe('Return NFT', () => {
    it('Escrow gets ownership after NFT is returned', async () => {
        await escrow.connect(nobita).startLease(1, 3600, { value: tokens(10) });
        await comp.connect(nobita).approve(escrow.address, 1);
        
        // Fast forward time so lease ends
        await ethers.provider.send('evm_increaseTime', [3600]);
        await ethers.provider.send('evm_mine');
        
        await escrow.connect(nobita).returnNFT(1);
        
        expect(await comp.ownerOf(1)).to.equal(escrow.address);
    });
});
});
