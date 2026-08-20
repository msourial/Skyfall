import { BigInt, Bytes, ethereum } from "@graphprotocol/graph-ts"
import {
  FlareWindFutures,
  FutureOpened,
  FutureSettled,
  CollateralAdded,
  ContractLiquidated
} from "../generated/FlareWindFutures/FlareWindFutures"
import { Future, Trade, ProtocolStats, Trader } from "../generated/schema"

const ZERO_BI = BigInt.fromI32(0)
const ONE_BI = BigInt.fromI32(1)
const ADDRESS_ZERO = '0x0000000000000000000000000000000000000000'

// Initialize protocol stats if not exists
function getOrCreateProtocolStats(): ProtocolStats {
  let protocolStats = ProtocolStats.load('1')
  if (protocolStats === null) {
    protocolStats = new ProtocolStats('1')
    protocolStats.totalTrades = ZERO_BI
    protocolStats.totalVolume = ZERO_BI
    protocolStats.openInterest = ZERO_BI
    protocolStats.totalTraders = ZERO_BI
    protocolStats.lastUpdated = ZERO_BI
    protocolStats.save()
  }
  return protocolStats as ProtocolStats
}

// Get or create a trader
function getOrCreateTrader(address: Bytes, timestamp: BigInt): Trader {
  let trader = Trader.load(address.toHexString())
  let protocolStats = getOrCreateProtocolStats()
  
  if (trader === null) {
    trader = new Trader(address.toHexString())
    trader.totalTrades = ZERO_BI
    trader.totalVolume = ZERO_BI
    trader.totalPnl = ZERO_BI
    trader.lastTraded = timestamp
    
    // Update protocol stats
    protocolStats.totalTraders = protocolStats.totalTraders.plus(ONE_BI)
    protocolStats.save()
  }
  
  return trader as Trader
}

export function handleFutureOpened(event: FutureOpened): void {
  // Create or update trader
  let trader = getOrCreateTrader(event.params.trader, event.block.timestamp)
  
  // Create new future
  let future = new Future(event.params.contractId.toHexString())
  future.contractId = event.params.contractId
  future.trader = event.params.trader.toHexString()
  future.isLong = event.params.isLong
  future.strikePrice = event.params.strikePrice
  future.notionalAmount = event.params.notionalAmount
  future.collateralAmount = event.params.collateralAmount
  future.collateralToken = event.params.collateralToken
  future.expiryTimestamp = event.params.expiryTimestamp
  future.isSettled = false
  future.pnl = ZERO_BI
  future.createdAt = event.block.timestamp
  future.updatedAt = event.block.timestamp
  future.save()
  
  // Create trade entry
  let tradeId = event.transaction.hash.toHexString() + '-' + event.logIndex.toString()
  let trade = new Trade(tradeId)
  trade.future = future.id
  trade.type = 'OPEN'
  trade.price = event.params.strikePrice
  trade.amount = event.params.notionalAmount
  trade.timestamp = event.block.timestamp
  trade.transactionHash = event.transaction.hash
  trade.gasUsed = event.block.gasUsed
  trade.gasPrice = event.transaction.gasPrice
  trade.save()
  
  // Update trader stats
  trader.totalTrades = trader.totalTrades.plus(ONE_BI)
  trader.totalVolume = trader.totalVolume.plus(event.params.notionalAmount)
  trader.lastTraded = event.block.timestamp
  trader.save()
  
  // Update protocol stats
  let protocolStats = getOrCreateProtocolStats()
  protocolStats.totalTrades = protocolStats.totalTrades.plus(ONE_BI)
  protocolStats.totalVolume = protocolStats.totalVolume.plus(event.params.notionalAmount)
  protocolStats.openInterest = protocolStats.openInterest.plus(event.params.notionalAmount)
  protocolStats.lastUpdated = event.block.timestamp
  protocolStats.save()
}

export function handleFutureSettled(event: FutureSettled): void {
  let future = Future.load(event.params.contractId.toHexString())
  if (future === null) return
  
  // Update future
  future.isSettled = true
  future.pnl = event.params.pnl
  future.updatedAt = event.block.timestamp
  future.save()
  
  // Create trade entry
  let tradeId = event.transaction.hash.toHexString() + '-' + event.logIndex.toString()
  let trade = new Trade(tradeId)
  trade.future = future.id
  trade.type = 'CLOSE'
  trade.price = event.params.settlementPrice
  trade.amount = future.notionalAmount
  trade.timestamp = event.block.timestamp
  trade.transactionHash = event.transaction.hash
  trade.gasUsed = event.block.gasUsed
  trade.gasPrice = event.transaction.gasPrice
  trade.save()
  
  // Update trader stats
  let trader = Trader.load(future.trader)
  if (trader !== null) {
    trader.totalPnl = trader.totalPnl.plus(event.params.pnl)
    trader.lastTraded = event.block.timestamp
    trader.save()
  }
  
  // Update protocol stats
  let protocolStats = getOrCreateProtocolStats()
  protocolStats.openInterest = protocolStats.openInterest.minus(future.notionalAmount)
  protocolStats.lastUpdated = event.block.timestamp
  protocolStats.save()
}

export function handleCollateralAdded(event: CollateralAdded): void {
  let future = Future.load(event.params.contractId.toHexString())
  if (future === null) return
  
  // Update future collateral
  future.collateralAmount = future.collateralAmount.plus(event.params.amount)
  future.updatedAt = event.block.timestamp
  future.save()
  
  // Create trade entry
  let tradeId = event.transaction.hash.toHexString() + '-' + event.logIndex.toString()
  let trade = new Trade(tradeId)
  trade.future = future.id
  trade.type = 'ADD_COLLATERAL'
  trade.price = future.strikePrice
  trade.amount = event.params.amount
  trade.timestamp = event.block.timestamp
  trade.transactionHash = event.transaction.hash
  trade.gasUsed = event.block.gasUsed
  trade.gasPrice = event.transaction.gasPrice
  trade.save()
}

export function handleContractLiquidated(event: ContractLiquidated): void {
  let future = Future.load(event.params.contractId.toHexString())
  if (future === null) return
  
  // Update future
  future.isSettled = true
  future.updatedAt = event.block.timestamp
  future.save()
  
  // Create trade entry
  let tradeId = event.transaction.hash.toHexString() + '-' + event.logIndex.toString()
  let trade = new Trade(tradeId)
  trade.future = future.id
  trade.type = 'LIQUIDATE'
  trade.price = ZERO_BI  // No price for liquidations
  trade.amount = event.params.liquidatedAmount
  trade.timestamp = event.block.timestamp
  trade.transactionHash = event.transaction.hash
  trade.gasUsed = event.block.gasUsed
  trade.gasPrice = event.transaction.gasPrice
  trade.save()
  
  // Update protocol stats
  let protocolStats = getOrCreateProtocolStats()
  protocolStats.openInterest = protocolStats.openInterest.minus(future.notionalAmount)
  protocolStats.lastUpdated = event.block.timestamp
  protocolStats.save()
}
