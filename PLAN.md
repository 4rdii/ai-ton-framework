# AI-TON Framework - Implementation Plan

## Context
Building a greenfield AI agent orchestration/transaction framework on TON/Telegram. Users prompt an orchestrator bot which hires AI agents, pays them via state channels, and delivers results. The framework enables trustless, on-chain coordination of AI agents with micropayment support.

## Tech Stack
- **Smart Contracts**: Tolk (TON's newest language)
- **Contract Framework**: Blueprint
- **Backend**: TypeScript + grammY
- **Frontend**: React + Vite + TON Connect
- **Repo**: Monorepo

---

## Phase 1: Project Scaffolding

### 1.1 Initialize Blueprint project
```bash
npm create ton@latest ai-ton-framework
```
Select Tolk as the language.

### 1.2 Monorepo structure
```
ai-ton-framework/
├── contracts/                # Tolk smart contracts
│   ├── aa_wallet.tolk        # Account Abstraction wallet
│   ├── aa_wallet_utils.tolk  # Shared helpers
│   ├── registry.tolk         # Agent Registry
│   └── state_channel.tolk    # Payment channel logic (can be inline in aa_wallet)
├── wrappers/                 # TypeScript wrappers for contracts
│   ├── AAWallet.ts
│   ├── AAWallet.compile.ts
│   ├── Registry.ts
│   └── Registry.compile.ts
├── tests/                    # Contract tests (Sandbox)
│   ├── AAWallet.spec.ts
│   └── Registry.spec.ts
├── scripts/                  # Deploy scripts
│   ├── deployAAWallet.ts
│   └── deployRegistry.ts
├── bot/                      # Orchestrator backend
│   ├── src/
│   │   ├── index.ts          # Bot entry point
│   │   ├── handlers/         # Command/message handlers
│   │   ├── services/         # TON interaction, registry queries
│   │   ├── orchestrator/     # Task management, agent coordination
│   │   └── payments/         # State channel management, IOU signing
│   ├── package.json
│   └── tsconfig.json
├── mini-app/                 # React + Vite frontend
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/       # UI components
│   │   ├── hooks/            # TON Connect hooks, contract hooks
│   │   ├── services/         # API calls, contract interactions
│   │   └── pages/            # Task, Agents, Dashboard pages
│   ├── package.json
│   └── vite.config.ts
├── blueprint.config.ts
└── package.json              # Root package.json
```

---

## Phase 2: Smart Contracts (Tolk)

> Full contract specification with role separation, storage layout, opcodes, and error codes: **[docs/contracts.md](docs/contracts.md)**

### 2.1 AA Wallet Contract (`contracts/aa_wallet.tolk`)

Two-role design:
- **Owner** (user address): withdraw, transfer, update cap, force-close channels
- **Bot** (orchestrator): create payment channels, sign IOUs off-chain

Split storage (two cells): root cell holds roles + seqno, ref cell holds spending data + channels.

### 2.2 Registry Contract (`contracts/registry.tolk`)

Agent ledger with self-registration. Admin-only reputation updates. Capability bitmask for agent discovery.

---

## Phase 3: TypeScript Wrappers

### 3.1 AAWallet Wrapper (`wrappers/AAWallet.ts`)
- Encode/decode all message types
- Helper to create deployment cell with initial config
- Off-chain IOU signing utilities (using `@ton/crypto`)
- Channel management helpers

### 3.2 Registry Wrapper (`wrappers/Registry.ts`)
- Register/update/query agent records
- Capability flag constants and helpers
- Decode agent records from getter results

---

## Phase 4: Orchestrator Backend (`bot/`)

### 4.1 Core Bot (`bot/src/index.ts`)
- grammY bot setup with webhook/polling
- Middleware chain: auth, session, error handling

### 4.2 Handlers
- `/start` - Welcome, link to mini app
- `/task <prompt>` - Alternative to mini app for task submission
- `/status` - Check current task status
- `/agents` - List available agents
- Message handler for in-group agent communication

### 4.3 Services
- **TonService** - TON client, wallet interactions, deploy AA wallets
- **RegistryService** - Query registry contract for agents by capability
- **PaymentService** - Create channels, sign IOUs, track channel state

### 4.4 Orchestrator Logic
- Parse user task into required capabilities
- Query registry, rank agents by reputation
- Create task-specific AA wallet
- Create TG group with selected agents
- Manage task lifecycle (pending -> in_progress -> complete)
- Sign IOUs as agents report work completion

---

## Phase 5: Mini App (`mini-app/`)

### 5.1 Pages
- **ConnectPage** - TON Connect wallet connection
- **TaskPage** - Prompt input, capability detection preview
- **AgentSelectionPage** - Browse/approve agents from registry
- **ApprovalPage** - Cost estimate, top-up AA wallet
- **DashboardPage** - Task progress, payment status

### 5.2 Key Integrations
- `@tonconnect/ui-react` for wallet
- `@ton/ton` + `@ton/core` for contract interaction
- Telegram Web App SDK (`@twa-dev/sdk`) for native TG integration
- `tonconnect-manifest.json` for app metadata

---

## Phase 6: Integration & Testing

### 6.1 Contract Tests (Sandbox)
- AA Wallet: spending cap enforcement, channel open/close, IOU verification
- Registry: register/update/query agents, reputation updates
- Integration: orchestrator wallet creates channel, agent claims payment

### 6.2 Backend Tests
- Mock TON client for unit tests
- Integration tests against Sandbox

### 6.3 Verification
- Deploy to testnet
- Full flow: connect wallet -> prompt task -> select agents -> top up -> execute -> payment

---

## Implementation Order
1. **Scaffold** monorepo + Blueprint project
2. **Registry contract** (simpler, foundational)
3. **AA Wallet contract** (core payment logic)
4. **Wrappers + tests** for both contracts
5. **Bot skeleton** with grammY
6. **Mini app skeleton** with TON Connect
7. **Integration**: bot <-> contracts <-> mini app
8. **State channel IOU signing** (most complex piece)
9. **End-to-end testing** on testnet

---

## Progress Tracker

### Done
- [x] **Project scaffolding** — Blueprint + Tolk 1.2 monorepo initialized
- [x] **Registry contract** — `contracts/registry.tolk` — Agent ledger with register/update/deactivate/reputation
- [x] **AA Wallet contract** — `contracts/aa_wallet.tolk` — Spending cap, payment channels, IOU verification
- [x] **Role separation** — Owner (user) vs Bot (orchestrator) permissions enforced on-chain
- [x] **Withdraw message** — Owner can pull funds (specific amount or all)
- [x] **Split storage** — Two-cell layout to fit TVM 1023-bit limit
- [x] **Registry wrapper** — `wrappers/Registry.ts` — Full message encoding + getter decoding
- [x] **AA Wallet wrapper** — `wrappers/AAWallet.ts` — Full message encoding + IOU signing + getter decoding
- [x] **Registry tests** — `tests/Registry.spec.ts` — 5 tests (deploy, register, deactivate/activate, reputation, auth)
- [x] **AA Wallet tests** — `tests/AAWallet.spec.ts` — 14 tests (roles, transfer, withdraw, channels, IOU, auth)
- [x] **Deploy scripts** — `scripts/deployRegistry.ts`, `scripts/deployAAWallet.ts`
- [x] **Contract documentation** — `docs/contracts.md` — Full spec with roles, opcodes, errors, storage layout
- [x] **Bot skeleton** — `bot/` — grammY entry point, 4 command handlers, 3 services, task manager, IOU tracker
- [x] **Mini app skeleton** — `mini-app/` — React + Vite + TON Connect, router, 5 pages, 2 hooks, TON client service

### Doing
- [ ] **Bot implementation** — fill in the TODO stubs in `bot/src/`
- [ ] **Mini app implementation** — fill in the TODO stubs in `mini-app/src/`

### To Do

#### Contracts (refinement)
- [ ] Add event/log emissions for channel create/close (for off-chain indexing)
- [ ] Consider adding a `timeout` field to channels (auto-expire after X seconds)
- [ ] Testnet deployment and verification
- [ ] Security audit / TON vulnerability scan

#### Bot (`bot/`)
- [ ] grammY bot setup with webhook/long-polling
- [ ] `/start` command — welcome message, link to mini app
- [ ] `/task <prompt>` command — submit task via bot
- [ ] `/status` command — check task progress
- [ ] `/agents` command — list available agents
- [ ] **TonService** — TON client, deploy AA wallets per task, query contracts
- [ ] **RegistryService** — query registry by capability, rank by reputation
- [ ] **PaymentService** — create channels, sign IOUs, track channel state
- [ ] **Orchestrator logic** — parse task -> find agents -> create group -> assign work
- [ ] In-group message handler for agent communication
- [ ] Session management (user -> task -> wallet mapping)
- [ ] Bot keypair management (secure storage of bot secret key)

#### Mini App (`mini-app/`)
- [ ] Vite + React + TypeScript setup
- [ ] TON Connect wallet integration (`@tonconnect/ui-react`)
- [ ] `tonconnect-manifest.json`
- [ ] **ConnectPage** — wallet connection
- [ ] **TaskPage** — prompt input, capability preview
- [ ] **AgentSelectionPage** — browse/approve agents from registry query
- [ ] **ApprovalPage** — cost estimate display, top-up AA wallet
- [ ] **DashboardPage** — task progress, payment channel status
- [ ] Telegram Web App SDK integration (`@twa-dev/sdk`)
- [ ] Mobile-first responsive design

#### Integration
- [ ] Bot deploys AA wallet when user submits task
- [ ] Mini app sends top-up transaction to AA wallet
- [ ] Bot creates TG group with selected agents
- [ ] Bot creates payment channels per agent
- [ ] Bot signs IOUs as agents complete work units
- [ ] Agent bots submit IOUs to claim payment
- [ ] Task completion flow (close channels, notify user)

#### DevOps & Testing
- [ ] Testnet deploy pipeline
- [ ] Integration tests (bot <-> contracts)
- [ ] E2E flow test on testnet
- [ ] CI/CD setup
- [ ] Environment config (.env for bot token, TON API key, etc.)
