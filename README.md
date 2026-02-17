# Staking Contract

Simple staking smart contract where users can stake ERC20 tokens and earn rewards over time.

## Features

- ✅ Stake ERC20 tokens
- ✅ Withdraw staked tokens anytime
- ✅ Earn rewards proportional to staking time and amount
- ✅ Claim accumulated rewards
- ✅ Owner can adjust reward rate
- ✅ Protected against reentrancy attacks
- ✅ Full test coverage (18 tests)

## How It Works

1. **Stake tokens:** Users deposit tokens into the contract
2. **Earn rewards:** Rewards accumulate every second based on:
   - Amount staked
   - Time elapsed
   - Reward rate (set by owner)
3. **Withdraw:** Users can withdraw their staked tokens anytime
4. **Claim rewards:** Users can claim accumulated rewards separately

## Reward Formula
```
rewards = (time_elapsed * reward_rate * amount_staked) / 1e18
```

**Example:**
- User stakes 1,000 tokens
- Reward rate: 0.001 tokens/second
- After 1 day (86,400 seconds)
- Rewards = 86,400 * 0.001 * 1,000 = **86,400 tokens**

## Tech Stack

- Solidity ^0.8.20
- Hardhat
- OpenZeppelin Contracts (ERC20, Ownable, ReentrancyGuard)
- ethers.js
- Mocha & Chai (testing)

## Installation
```bash
npm install
```

## Run Tests
```bash
npx hardhat test
```

## Deploy (local)
```bash
npx hardhat run scripts/deploy.js
```

## Contract Functions

### User Functions

- `stake(uint256 amount)` - Stake tokens
- `withdraw(uint256 amount)` - Withdraw staked tokens
- `claimRewards()` - Claim accumulated rewards
- `pendingRewards(address user)` - View pending rewards (read-only)

### Owner Functions

- `setRewardRate(uint256 newRate)` - Update reward rate
- `depositRewards(uint256 amount)` - Add tokens for reward distribution
- `emergencyWithdraw(uint256 amount)` - Emergency token withdrawal

## Security Features

- ✅ **ReentrancyGuard:** Protects against reentrancy attacks
- ✅ **Ownable:** Only owner can modify critical parameters
- ✅ **Input validation:** Prevents staking/withdrawing 0 tokens
- ✅ **Balance checks:** Prevents withdrawing more than staked

## Gas Costs (Approximate)

| Function      | Gas Cost |
|---------------|----------|
| stake         | ~117,000 |
| withdraw      | ~86,000  |
| claimRewards  | ~64,000  |

## Real-World Use Cases

This staking mechanism is similar to:
- **Lido (stETH):** Stake ETH, earn staking rewards
- **Aave:** Stake AAVE, earn rewards
- **Curve:** Stake CRV, earn trading fees
- **SushiSwap:** Stake SUSHI, earn platform revenue

## License

MIT