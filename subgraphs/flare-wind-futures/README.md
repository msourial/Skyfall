# Flare Wind Futures Subgraph

This subgraph indexes events from the FlareWindFutures smart contract to provide efficient blockchain data querying.

## Prerequisites

- Node.js (v14+)
- Yarn or npm
- Graph CLI: `npm install -g @graphprotocol/graph-cli`

## Setup

1. Install dependencies:
   ```bash
   yarn install
   ```

2. Authenticate with The Graph:
   ```bash
   graph auth --product hosted-service YOUR_ACCESS_TOKEN
   ```

3. Update the subgraph configuration:
   - Open `subgraph.yaml`
   - Replace `YOUR_DEPLOYED_CONTRACT_ADDRESS` with your contract address
   - Set the correct `startBlock`

## Development Commands

- Generate types: `yarn codegen`
- Build: `yarn build`
- Deploy: `yarn deploy`

## Query Examples

### Get Open Positions for a Trader
```graphql
{
  futures(where: { trader: "0x...", isSettled: false }) {
    id
    strikePrice
    notionalAmount
    collateralAmount
    expiryTimestamp
  }
}
```

### Get Trade History
```graphql
{
  trades(
    where: { future: "0x..." }
    orderBy: timestamp
    orderDirection: desc
  ) {
    type
    price
    amount
    timestamp
  }
}
```

### Get Protocol Stats
```graphql
{
  protocolStats(id: "1") {
    totalTrades
    totalVolume
    openInterest
    totalTraders
  }
}
```

## Deployment

1. Deploy to The Graph hosted service:
   ```bash
   yarn deploy
   ```

2. Access your subgraph dashboard at: https://thegraph.com/hosted-service/subgraph/your-username/your-subgraph
