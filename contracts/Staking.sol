// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title Staking
 * @dev Simple staking contract where users can stake ERC20 tokens and earn rewards over time
 */
contract Staking is Ownable, ReentrancyGuard {
    
    // El token que se stakea y con el que se pagan rewards
    IERC20 public stakingToken;
    
    // Reward rate: tokens por segundo por cada token stakeado
    // Ejemplo: si rewardRate = 1e15, significa 0.001 tokens/segundo por token stakeado
    uint256 public rewardRate;
    
    // Total de tokens stakeados en el contrato
    uint256 public totalStaked;

    // Información de cada usuario
    struct StakeInfo {
        uint256 amount;        // Cantidad stakeada
        uint256 rewardDebt;    // Rewards ya reclamados (para cálculo)
        uint256 pendingRewards; // Rewards acumulados pero no reclamados
        uint256 lastUpdateTime; // Última vez que se actualizaron los rewards
    }

    // Mapeo: dirección del usuario => su información de stake
    mapping(address => StakeInfo) public stakes;

    // Eventos (para que el frontend pueda escuchar)
    event Staked(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event RewardsClaimed(address indexed user, uint256 amount);
    event RewardRateUpdated(uint256 newRate);

    /**
     * @dev Constructor
     * @param _stakingToken Dirección del token ERC20 que se usará para staking
     * @param _rewardRate Tasa de reward inicial (tokens por segundo)
     */
    constructor(address _stakingToken, uint256 _rewardRate) Ownable(msg.sender) {
        require(_stakingToken != address(0), "Invalid token address");
        stakingToken = IERC20(_stakingToken);
        rewardRate = _rewardRate;
    }

    /**
     * @dev Stakear tokens
     * @param _amount Cantidad de tokens a stakear
     */
    function stake(uint256 _amount) external nonReentrant {
        require(_amount > 0, "Cannot stake 0");

        // Actualizar rewards antes de modificar el stake
        _updateRewards(msg.sender);

        // Transferir tokens del usuario al contrato
        stakingToken.transferFrom(msg.sender, address(this), _amount);

        // Actualizar información del usuario
        stakes[msg.sender].amount += _amount;
        stakes[msg.sender].lastUpdateTime = block.timestamp;
        
        // Actualizar total stakeado
        totalStaked += _amount;

        emit Staked(msg.sender, _amount);
    }

    /**
     * @dev Retirar tokens stakeados
     * @param _amount Cantidad a retirar
     */
    function withdraw(uint256 _amount) external nonReentrant {
        require(_amount > 0, "Cannot withdraw 0");
        require(stakes[msg.sender].amount >= _amount, "Insufficient staked amount");

        // Actualizar rewards antes de modificar el stake
        _updateRewards(msg.sender);

        // Actualizar información del usuario
        stakes[msg.sender].amount -= _amount;
        stakes[msg.sender].lastUpdateTime = block.timestamp;
        
        // Actualizar total stakeado
        totalStaked -= _amount;

        // Transferir tokens de vuelta al usuario
        stakingToken.transfer(msg.sender, _amount);

        emit Withdrawn(msg.sender, _amount);
    }

    /**
     * @dev Reclamar rewards acumulados
     */
    function claimRewards() external nonReentrant {
        // Actualizar rewards
        _updateRewards(msg.sender);

        uint256 rewards = stakes[msg.sender].pendingRewards;
        require(rewards > 0, "No rewards to claim");

        // Resetear rewards pendientes
        stakes[msg.sender].pendingRewards = 0;

        // Transferir rewards
        stakingToken.transfer(msg.sender, rewards);

        emit RewardsClaimed(msg.sender, rewards);
    }

    /**
     * @dev Ver rewards pendientes de un usuario (sin modificar estado)
     * @param _user Dirección del usuario
     * @return Cantidad de rewards pendientes
     */
    function pendingRewards(address _user) external view returns (uint256) {
        StakeInfo memory userStake = stakes[_user];
        
        if (userStake.amount == 0) {
            return userStake.pendingRewards;
        }

        // Calcular rewards desde la última actualización
        uint256 timePassed = block.timestamp - userStake.lastUpdateTime;
        uint256 newRewards = (timePassed * rewardRate * userStake.amount) / 1e18;
        
        return userStake.pendingRewards + newRewards;
    }

    /**
     * @dev Actualizar rewards de un usuario (función interna)
     * @param _user Dirección del usuario
     */
    function _updateRewards(address _user) internal {
        StakeInfo storage userStake = stakes[_user];

        if (userStake.amount > 0) {
            // Calcular tiempo transcurrido desde última actualización
            uint256 timePassed = block.timestamp - userStake.lastUpdateTime;
            
            // Calcular nuevos rewards
            // Formula: rewards = tiempo * rewardRate * cantidad_stakeada / 1e18
            uint256 newRewards = (timePassed * rewardRate * userStake.amount) / 1e18;
            
            // Acumular rewards
            userStake.pendingRewards += newRewards;
        }

        // Actualizar timestamp
        userStake.lastUpdateTime = block.timestamp;
    }

    /**
     * @dev Cambiar la tasa de rewards (solo owner)
     * @param _newRate Nueva tasa de reward
     */
    function setRewardRate(uint256 _newRate) external onlyOwner {
        rewardRate = _newRate;
        emit RewardRateUpdated(_newRate);
    }

    /**
     * @dev Depositar tokens para rewards (solo owner)
     * @param _amount Cantidad de tokens para rewards
     */
    function depositRewards(uint256 _amount) external onlyOwner {
        require(_amount > 0, "Cannot deposit 0");
        stakingToken.transferFrom(msg.sender, address(this), _amount);
    }

    /**
     * @dev Emergency: retirar tokens del contrato (solo owner)
     * SOLO usar en emergencias
     */
    function emergencyWithdraw(uint256 _amount) external onlyOwner {
        stakingToken.transfer(msg.sender, _amount);
    }
}