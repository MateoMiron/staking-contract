const hre = require("hardhat");

async function main() {
  console.log("Deploying contracts...\n");

  // 1. Deploy del token ERC20 (para testing)
  console.log("1. Deploying ERC20 Token...");
  const Token = await hre.ethers.getContractFactory("MyToken");
  const token = await Token.deploy(hre.ethers.parseEther("10000000")); // 10M tokens
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log("Token deployed to:", tokenAddress);

  // 2. Deploy del contrato de Staking
  console.log("\n2. Deploying Staking Contract...");
  const rewardRate = hre.ethers.parseEther("0.001"); // 0.001 tokens per second
  const Staking = await hre.ethers.getContractFactory("Staking");
  const staking = await Staking.deploy(tokenAddress, rewardRate);
  await staking.waitForDeployment();
  const stakingAddress = await staking.getAddress();
  console.log("Staking deployed to:", stakingAddress);

  // 3. Depositar tokens para rewards (opcional pero recomendado)
  console.log("\n3. Depositing rewards to Staking Contract...");
  const rewardAmount = hre.ethers.parseEther("1000000"); // 1M tokens for rewards
  await token.approve(stakingAddress, rewardAmount);
  await staking.depositRewards(rewardAmount);
  console.log("Deposited", hre.ethers.formatEther(rewardAmount), "tokens for rewards");

  // Resumen
  console.log("\n" + "=".repeat(50));
  console.log("DEPLOYMENT SUMMARY");
  console.log("=".repeat(50));
  console.log("Token Address:   ", tokenAddress);
  console.log("Staking Address: ", stakingAddress);
  console.log("Reward Rate:     ", hre.ethers.formatEther(rewardRate), "tokens/second");
  console.log("=".repeat(50));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});