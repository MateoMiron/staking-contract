const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("Staking", function () {
  let staking;
  let token;
  let owner;
  let user1;
  let user2;

  // Helper: avanzar tiempo en la blockchain
  async function advanceTime(seconds) {
    await time.increase(seconds);
  }

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    // 1. Deploy del token ERC20 (reutilizamos MyToken del proyecto anterior)
    const Token = await ethers.getContractFactory("MyToken");
    token = await Token.deploy(ethers.parseEther("10000000")); // 10M tokens

    // 2. Deploy del contrato de staking
    const rewardRate = ethers.parseEther("0.001"); // 0.001 tokens/segundo
    const Staking = await ethers.getContractFactory("Staking");
    staking = await Staking.deploy(await token.getAddress(), rewardRate);

    // 3. Dar tokens a los usuarios para testing
    await token.transfer(user1.address, ethers.parseEther("1000"));
    await token.transfer(user2.address, ethers.parseEther("1000"));

    // 4. Depositar tokens en el contrato para rewards
    await token.approve(await staking.getAddress(), ethers.parseEther("1000000"));
    await staking.depositRewards(ethers.parseEther("1000000"));

    // 5. Aprobar que el contrato de staking pueda mover tokens de los usuarios
    await token.connect(user1).approve(await staking.getAddress(), ethers.parseEther("1000"));
    await token.connect(user2).approve(await staking.getAddress(), ethers.parseEther("1000"));
  });

  describe("Deployment", function () {
    it("Should set the correct staking token", async function () {
      expect(await staking.stakingToken()).to.equal(await token.getAddress());
    });

    it("Should set the correct reward rate", async function () {
      expect(await staking.rewardRate()).to.equal(ethers.parseEther("0.001"));
    });

    it("Should set the correct owner", async function () {
      expect(await staking.owner()).to.equal(owner.address);
    });
  });

  describe("Staking", function () {
    it("Should allow users to stake tokens", async function () {
      const stakeAmount = ethers.parseEther("100");
      
      await staking.connect(user1).stake(stakeAmount);

      const userStake = await staking.stakes(user1.address);
      expect(userStake.amount).to.equal(stakeAmount);
      expect(await staking.totalStaked()).to.equal(stakeAmount);
    });

    it("Should not allow staking 0 tokens", async function () {
      await expect(
        staking.connect(user1).stake(0)
      ).to.be.revertedWith("Cannot stake 0");
    });

    it("Should update user's balance after staking", async function () {
      const initialBalance = await token.balanceOf(user1.address);
      const stakeAmount = ethers.parseEther("100");

      await staking.connect(user1).stake(stakeAmount);

      const finalBalance = await token.balanceOf(user1.address);
      expect(finalBalance).to.equal(initialBalance - stakeAmount);
    });
  });

  describe("Withdrawing", function () {
    beforeEach(async function () {
      // Stakear primero
      await staking.connect(user1).stake(ethers.parseEther("100"));
    });

    it("Should allow users to withdraw staked tokens", async function () {
      const withdrawAmount = ethers.parseEther("50");
      
      await staking.connect(user1).withdraw(withdrawAmount);

      const userStake = await staking.stakes(user1.address);
      expect(userStake.amount).to.equal(ethers.parseEther("50"));
    });

    it("Should not allow withdrawing more than staked", async function () {
      await expect(
        staking.connect(user1).withdraw(ethers.parseEther("200"))
      ).to.be.revertedWith("Insufficient staked amount");
    });

    it("Should not allow withdrawing 0 tokens", async function () {
      await expect(
        staking.connect(user1).withdraw(0)
      ).to.be.revertedWith("Cannot withdraw 0");
    });

    it("Should return tokens to user after withdrawal", async function () {
      const initialBalance = await token.balanceOf(user1.address);
      const withdrawAmount = ethers.parseEther("50");

      await staking.connect(user1).withdraw(withdrawAmount);

      const finalBalance = await token.balanceOf(user1.address);
      expect(finalBalance).to.equal(initialBalance + withdrawAmount);
    });
  });

  describe("Rewards", function () {
    beforeEach(async function () {
      // User1 stakea 100 tokens
      await staking.connect(user1).stake(ethers.parseEther("100"));
    });

    it("Should accumulate rewards over time", async function () {
      // Avanzar 1 día (86400 segundos)
      await advanceTime(86400);

      const pending = await staking.pendingRewards(user1.address);
      
      // Cálculo esperado:
      // 86400 segundos * 0.001 tokens/seg * 100 tokens stakeados = 8640 tokens
      const expected = ethers.parseEther("8640");
      
      // Permitimos un pequeño margen de error por redondeo
      expect(pending).to.be.closeTo(expected, ethers.parseEther("1"));
    });

    it("Should allow claiming rewards", async function () {
      // Avanzar tiempo
      await advanceTime(86400);

      const initialBalance = await token.balanceOf(user1.address);
      
      await staking.connect(user1).claimRewards();

      const finalBalance = await token.balanceOf(user1.address);
      expect(finalBalance).to.be.greaterThan(initialBalance);
    });

    it("Should not allow claiming if no rewards", async function () {
      await expect(
        staking.connect(user2).claimRewards()
      ).to.be.revertedWith("No rewards to claim");
    });

    it("Should reset pending rewards after claiming", async function () {
      await advanceTime(86400);
      await staking.connect(user1).claimRewards();

      const userStake = await staking.stakes(user1.address);
      expect(userStake.pendingRewards).to.equal(0);
    });

    it("Should calculate rewards correctly for multiple users", async function () {
      // User2 también stakea
      await staking.connect(user2).stake(ethers.parseEther("200"));

      // Avanzar tiempo
      await advanceTime(86400);

      const pending1 = await staking.pendingRewards(user1.address);
      const pending2 = await staking.pendingRewards(user2.address);

      // User2 stakeó el doble, debería tener el doble de rewards
      expect(pending2).to.be.closeTo(pending1 * 2n, ethers.parseEther("2"));
    });
  });

  describe("Admin functions", function () {
    it("Should allow owner to change reward rate", async function () {
      const newRate = ethers.parseEther("0.002");
      
      await staking.setRewardRate(newRate);

      expect(await staking.rewardRate()).to.equal(newRate);
    });

    it("Should not allow non-owner to change reward rate", async function () {
      await expect(
        staking.connect(user1).setRewardRate(ethers.parseEther("0.002"))
      ).to.be.reverted;
    });

    it("Should allow owner to deposit rewards", async function () {
      const depositAmount = ethers.parseEther("1000");
      
      await token.approve(await staking.getAddress(), depositAmount);
      await staking.depositRewards(depositAmount);

      // El balance del contrato debería aumentar
      const contractBalance = await token.balanceOf(await staking.getAddress());
      expect(contractBalance).to.be.greaterThan(0);
    });
  });
});