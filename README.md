# Task2Earn

## Project Description
Task2Earn is an achievement reward system built on Soroban. Users connect a Freighter wallet, complete predefined tasks, and claim XLM rewards directly on testnet. The app keeps task state on-chain so each user can complete a task only once.

## Project Vision
The goal of Task2Earn is to make simple community actions feel useful and verifiable on-chain. Instead of tracking progress in a private database, the contract stores completion data on the blockchain so rewards can be tied to a real wallet address.

## Key Features
- Freighter wallet connection with account selection support
- On-chain task completion tracking per wallet and task id
- Reward claim flow for two sample achievement cards
- Feedback banner for success and error states
- Lightweight frontend built for fast demoing on testnet

## Deployed Smartcontract Details
- Contract name: Task2EarnContract
- Contract id: CCWSOYJSIT5Q23M2URSWXCZJTX4A6WZIDQLF2SKX2PX7S6SUNVYXCFZG
- Network: Stellar Testnet
- Contract behavior: stores completed tasks by wallet address and task id, and rejects duplicate claims for the same user/task pair
- Source path: [contracts/hello-world/src/lib.rs](contracts/hello-world/src/lib.rs)

## UI Screenshots
The screenshots below are taken from the local docs folder.

- Contract deployment on Stellar Expert: [Screenshot From 2026-04-07 16-45-13.png](docs/Screenshot%20From%202026-04-07%2016-45-13.png)
- Task2Earn home screen: [Screenshot From 2026-04-07 17-42-38.png](docs/Screenshot%20From%202026-04-07%2017-42-38.png)
- Connected wallet and claimed rewards view: [Screenshot From 2026-04-07 17-42-44.png](docs/Screenshot%20From%202026-04-07%2017-42-44.png)

## Project Setup Guide
1. Build the contract from the workspace root:

	```bash
	cd contracts/hello-world
	stellar contract build
	```

2. Install frontend dependencies:

	```bash
	cd ../../frontend
	npm install
	```

3. Start the frontend locally:

	```bash
	npm run dev
	```

4. Open the app in your browser, connect Freighter, and claim a task reward on Stellar Testnet.

## Future Scope
- Add more task categories and reward tiers
- Replace the demo cards with real external verification flows
- Add a leaderboard or user profile view
- Support richer reward logic, such as badges or milestone bonuses
