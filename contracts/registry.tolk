tolk 1.2

// ============================================================
// Agent Registry Contract
// Stores agent records: name, TG bot username, reputation,
// wallet address, capabilities. Keyed by agent address hash.
// ============================================================

// --- Storage ---

struct RegistryStorage {
    admin: address
    agentCount: uint32
    agents: map<uint256, cell>   // address hash -> AgentRecord cell
}

fun RegistryStorage.load(): RegistryStorage {
    return RegistryStorage.fromCell(contract.getData());
}

fun RegistryStorage.save(self) {
    contract.setData(self.toCell());
}

struct AgentRecord {
    name: uint256
    botUsername: uint256
    reputation: uint32
    walletAddress: address
    capabilities: uint64
    isActive: bool
}

// --- Messages ---

struct(0x10000001) RegisterAgent {
    queryId: uint64
    name: uint256
    botUsername: uint256
    walletAddress: address
    capabilities: uint64
}

struct(0x10000002) UpdateAgent {
    queryId: uint64
    name: uint256
    botUsername: uint256
    walletAddress: address
    capabilities: uint64
}

struct(0x10000003) DeactivateAgent {
    queryId: uint64
}

struct(0x10000004) UpdateReputation {
    queryId: uint64
    agentAddress: address
    newReputation: uint32
}

struct(0x10000005) ActivateAgent {
    queryId: uint64
}

type RegistryMessage = RegisterAgent | UpdateAgent | DeactivateAgent | UpdateReputation | ActivateAgent;

// --- Helpers ---

fun addressToKey(addr: address): uint256 {
    return beginCell().storeAddress(addr).endCell().hash();
}

// --- Main Handler ---

fun onInternalMessage(in: InMessage) {
    val msg = lazy RegistryMessage.fromSlice(in.body);
    var storage = lazy RegistryStorage.load();

    match (msg) {
        RegisterAgent => {
            val key = addressToKey(in.senderAddress);

            val record = AgentRecord {
                name: msg.name,
                botUsername: msg.botUsername,
                reputation: 5000,
                walletAddress: msg.walletAddress,
                capabilities: msg.capabilities,
                isActive: true
            };

            storage.agents.set(key, record.toCell());
            storage.agentCount += 1;
            storage.save();
        }

        UpdateAgent => {
            val key = addressToKey(in.senderAddress);
            val existingCell = storage.agents.mustGet(key, 404);
            val existing = AgentRecord.fromCell(existingCell);

            val updated = AgentRecord {
                name: msg.name,
                botUsername: msg.botUsername,
                reputation: existing.reputation,
                walletAddress: msg.walletAddress,
                capabilities: msg.capabilities,
                isActive: existing.isActive
            };

            storage.agents.set(key, updated.toCell());
            storage.save();
        }

        DeactivateAgent => {
            val key = addressToKey(in.senderAddress);
            val existingCell = storage.agents.mustGet(key, 404);
            val existing = AgentRecord.fromCell(existingCell);

            val updated = AgentRecord {
                name: existing.name,
                botUsername: existing.botUsername,
                reputation: existing.reputation,
                walletAddress: existing.walletAddress,
                capabilities: existing.capabilities,
                isActive: false
            };

            storage.agents.set(key, updated.toCell());
            storage.save();
        }

        ActivateAgent => {
            val key = addressToKey(in.senderAddress);
            val existingCell = storage.agents.mustGet(key, 404);
            val existing = AgentRecord.fromCell(existingCell);

            val updated = AgentRecord {
                name: existing.name,
                botUsername: existing.botUsername,
                reputation: existing.reputation,
                walletAddress: existing.walletAddress,
                capabilities: existing.capabilities,
                isActive: true
            };

            storage.agents.set(key, updated.toCell());
            storage.save();
        }

        UpdateReputation => {
            assert(in.senderAddress == storage.admin) throw 401;
            assert(msg.newReputation <= 10000) throw 400;

            val key = addressToKey(msg.agentAddress);
            val existingCell = storage.agents.mustGet(key, 404);
            val existing = AgentRecord.fromCell(existingCell);

            val updated = AgentRecord {
                name: existing.name,
                botUsername: existing.botUsername,
                reputation: msg.newReputation,
                walletAddress: existing.walletAddress,
                capabilities: existing.capabilities,
                isActive: existing.isActive
            };

            storage.agents.set(key, updated.toCell());
            storage.save();
        }

        else => {
            assert(in.body.isEmpty()) throw 0xFFFF;
        }
    }
}

fun onBouncedMessage(in: InMessageBounced) {
}

// --- Getters ---

get fun getAgent(agentAddr: address): cell {
    val storage = lazy RegistryStorage.load();
    val key = addressToKey(agentAddr);
    return storage.agents.mustGet(key, 404);
}

get fun getAgentCount(): int {
    val storage = lazy RegistryStorage.load();
    return storage.agentCount;
}

get fun getAdmin(): address {
    val storage = lazy RegistryStorage.load();
    return storage.admin;
}
