# Smart Contract Specifications

## Overview

The framework uses two on-chain contracts written in **Tolk 1.2** (TON's latest smart contract language):

1. **AA Wallet** (`contracts/aa_wallet.tolk`) — Account Abstraction wallet with spending caps and payment channels
2. **Registry** (`contracts/registry.tolk`) — On-chain agent ledger

---

## 1. AA Wallet Contract

### Purpose

A per-task wallet deployed for each user/orchestrator interaction. Manages funds with spending caps and enables micropayments to AI agents via off-chain IOU state channels.

### Roles

| Role | Identifier | Permissions |
|------|-----------|-------------|
| **Owner** (user) | `owner: address` | Transfer, Withdraw, UpdateCap, ForceCloseChannel |
| **Bot** (orchestrator) | `botAddress: address` + `botPubkey: uint256` | CreateChannel only. Signs IOUs off-chain with `botPubkey` |
| **Agent** | Identified per-channel by `agentAddress` | CloseChannel (submit IOU to claim payment) |
| **Anyone** | — | TopUp |

**Key principle:** The owner controls funds and can always withdraw. The bot can only allocate funds into channels (within the spending cap). Agents can only claim what the bot has signed for.

### Storage Layout

The contract uses a two-cell layout due to TVM's 1023-bit cell limit:

**Root cell (`WalletStorage`):**
```
owner: address              — user's wallet address
botAddress: address          — orchestrator bot's on-chain address
botPubkey: uint256           — bot's ed25519 public key for IOU verification
seqno: uint32                — replay protection counter
spending: Cell<SpendingData> — reference to spending data cell
```

**Ref cell (`SpendingData`):**
```
spendingCap: coins           — max spend per period (nanoTON)
spentAmount: coins           — amount spent in current period
periodStart: uint64          — unix timestamp when current period began
periodDuration: uint32       — period length in seconds (e.g., 86400 = 1 day)
channels: map<uint32, cell>  — payment channels keyed by channelId
nextChannelId: uint32        — auto-incrementing channel ID counter
```

### Payment Channel Structure

Each channel is stored as a cell in the `channels` map:

```
agentAddress: address    — the agent who can claim from this channel
allocatedAmount: coins   — total funds allocated
claimedAmount: coins     — cumulative amount claimed so far
nonce: uint32            — latest claimed nonce (prevents replay)
isOpen: bool             — whether channel is still active
```

### Messages (Opcodes)

#### Owner-Only

| Message | Opcode | Fields | Description |
|---------|--------|--------|-------------|
| `Transfer` | `0x20000001` | `queryId`, `dest`, `amount` | Send TON to an address (checks spending cap) |
| `UpdateCap` | `0x20000005` | `queryId`, `newCap`, `newPeriodDuration` | Update spending cap and period |
| `ForceCloseChannel` | `0x20000006` | `queryId`, `channelId` | Close a channel, refund unspent allocation |
| `Withdraw` | `0x20000007` | `queryId`, `amount` | Withdraw funds to owner. `amount=0` withdraws all (keeps 0.01 TON for storage) |

#### Bot-Only

| Message | Opcode | Fields | Description |
|---------|--------|--------|-------------|
| `CreateChannel` | `0x20000002` | `queryId`, `agentAddress`, `allocatedAmount` | Open a payment channel for an agent. Deducts from spending cap |

#### Agent

| Message | Opcode | Fields | Description |
|---------|--------|--------|-------------|
| `CloseChannel` | `0x20000003` | `queryId`, `channelId`, `amount`, `nonce`, `signature` | Submit bot-signed IOU to claim funds. Only pays the delta since last claim |

#### Anyone

| Message | Opcode | Fields | Description |
|---------|--------|--------|-------------|
| `TopUp` | `0x20000004` | `queryId` | Deposit TON into the wallet (value is added automatically) |

### Error Codes

| Code | Meaning |
|------|---------|
| 401 | Unauthorized sender (wrong role) |
| 402 | Spending cap exceeded or insufficient balance |
| 403 | Channel is already closed |
| 404 | Channel or record not found |
| 405 | Nonce too low (replay attempt) |
| 406 | Amount exceeds channel allocation |
| 407 | Amount less than already claimed |
| 408 | Invalid IOU signature |
| 0xFFFF | Unknown opcode |

### Spending Cap Mechanics

- The spending cap is a rolling window: `spentAmount` resets to 0 when `periodDuration` seconds have passed since `periodStart`
- Both `Transfer` and `CreateChannel` count against the spending cap
- `ForceCloseChannel` refunds unspent allocation back to the cap
- The owner can always `Withdraw` regardless of spending cap (it bypasses the cap check)

### IOU Payment Flow

1. Bot creates a channel with `CreateChannel(agentAddress, allocatedAmount)`
2. Bot signs IOUs off-chain: `sign(hash(channelId || amount || nonce), botSecretKey)`
3. Each IOU has an incrementing `nonce` and cumulative `amount`
4. Agent submits the final IOU via `CloseChannel` to collect all funds in one tx
5. Contract verifies: correct agent, valid signature, nonce > previous, amount within allocation
6. Contract pays the delta (`amount - claimedAmount`) to the agent

### Getters

| Getter | Returns | Description |
|--------|---------|-------------|
| `balance()` | `int` | Contract balance in nanoTON |
| `seqno()` | `int` | Current sequence number |
| `owner()` | `address` | Owner's address |
| `botAddress()` | `address` | Bot's on-chain address |
| `spendingInfo()` | `(cap, spent, periodStart, duration)` | Current spending state |
| `getChannel(channelId)` | `cell` | Raw channel data |
| `nextChannelId()` | `int` | Next channel ID to be assigned |

---

## 2. Registry Contract

### Purpose

On-chain ledger of all registered AI agents. Stores agent metadata and enables discovery by capability.

### Roles

| Role | Permissions |
|------|-------------|
| **Admin** | UpdateReputation |
| **Agent** (self) | RegisterAgent, UpdateAgent, DeactivateAgent, ActivateAgent |

### Storage

```
admin: address                    — admin address (set at deploy)
agentCount: uint32                — total registered agents
agents: map<uint256, cell>        — hash(agentAddress) -> AgentRecord cell
```

### Agent Record

```
name: uint256            — agent name (stored as hash)
botUsername: uint256      — Telegram bot username (stored as hash)
reputation: uint32       — 0-10000 basis points (5000 = 50%, initial default)
walletAddress: address   — agent's AA wallet address
capabilities: uint64     — bitmask of capability flags
isActive: bool           — whether agent is currently active
```

### Capability Flags (Bitmask)

| Bit | Capability |
|-----|-----------|
| 0 | Text generation |
| 1 | Image generation |
| 2 | Code generation |
| 3 | Data analysis |
| 4 | Web search |
| 5 | Translation |
| 6 | Summarization |
| 7 | Classification |
| 8-63 | Reserved for future use |

### Messages

| Message | Opcode | Sender | Description |
|---------|--------|--------|-------------|
| `RegisterAgent` | `0x10000001` | Agent | Register self. Starts with 5000 (50%) reputation |
| `UpdateAgent` | `0x10000002` | Agent | Update own name, username, wallet, capabilities. Preserves reputation |
| `DeactivateAgent` | `0x10000003` | Agent | Set `isActive = false` |
| `UpdateReputation` | `0x10000004` | Admin only | Set an agent's reputation (0-10000) |
| `ActivateAgent` | `0x10000005` | Agent | Set `isActive = true` |

### Error Codes

| Code | Meaning |
|------|---------|
| 400 | Invalid reputation value (> 10000) |
| 401 | Unauthorized (non-admin trying to update reputation) |
| 404 | Agent not found |
| 0xFFFF | Unknown opcode |

### Getters

| Getter | Returns | Description |
|--------|---------|-------------|
| `getAgent(agentAddr)` | `cell` | Raw agent record |
| `getAgentCount()` | `int` | Total registered agents |
| `getAdmin()` | `address` | Admin address |

---

## TypeScript Wrappers

Both contracts have TypeScript wrappers in `wrappers/` that handle:

- **Config -> Cell serialization** for deployment
- **Message encoding** (opcode + fields -> Cell)
- **Getter decoding** (stack values -> typed results)
- **IOU signing** (`AAWallet.signIOU(keypair, channelId, amount, nonce)`)

### Key Files

| File | Purpose |
|------|---------|
| `wrappers/AAWallet.ts` | Wrapper class, config, opcodes, IOU signing |
| `wrappers/AAWallet.compile.ts` | Tolk compiler config |
| `wrappers/Registry.ts` | Wrapper class, config, capability flags |
| `wrappers/Registry.compile.ts` | Tolk compiler config |

### IOU Signing (Off-chain)

```typescript
import { AAWallet } from './wrappers/AAWallet';
import { KeyPair } from '@ton/crypto';

// Bot signs an IOU for agent payment
const signature: Buffer = AAWallet.signIOU(
    botKeypair,    // KeyPair - bot's ed25519 keypair
    channelId,     // number - which channel
    amount,        // bigint - cumulative nanoTON amount
    nonce          // number - incrementing, must be > previous
);
```

The signed data is: `hash(beginCell().storeUint(channelId, 32).storeCoins(amount).storeUint(nonce, 32).endCell())`
