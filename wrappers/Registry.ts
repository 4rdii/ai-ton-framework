import {
    Address,
    beginCell,
    Cell,
    Contract,
    ContractABI,
    contractAddress,
    ContractProvider,
    Sender,
    SendMode,
} from '@ton/core';

export type RegistryConfig = {
    admin: Address;
};

export function registryConfigToCell(config: RegistryConfig): Cell {
    return beginCell()
        .storeAddress(config.admin)
        .storeUint(0, 32) // agentCount
        .storeDict(null)   // empty agents dictionary
        .endCell();
}

// Capability flags
export const Capabilities = {
    TEXT_GENERATION: 1n << 0n,
    IMAGE_GENERATION: 1n << 1n,
    CODE_GENERATION: 1n << 2n,
    DATA_ANALYSIS: 1n << 3n,
    WEB_SEARCH: 1n << 4n,
    TRANSLATION: 1n << 5n,
    SUMMARIZATION: 1n << 6n,
    CLASSIFICATION: 1n << 7n,
} as const;

export const Opcodes = {
    REGISTER_AGENT: 0x10000001,
    UPDATE_AGENT: 0x10000002,
    DEACTIVATE_AGENT: 0x10000003,
    UPDATE_REPUTATION: 0x10000004,
    ACTIVATE_AGENT: 0x10000005,
};

export type AgentRecord = {
    name: bigint;
    botUsername: bigint;
    reputation: number;
    walletAddress: Address;
    capabilities: bigint;
    isActive: boolean;
};

export class Registry implements Contract {
    abi: ContractABI = { name: 'Registry' };

    constructor(
        readonly address: Address,
        readonly init?: { code: Cell; data: Cell }
    ) {}

    static createFromAddress(address: Address) {
        return new Registry(address);
    }

    static createFromConfig(config: RegistryConfig, code: Cell, workchain = 0) {
        const data = registryConfigToCell(config);
        const init = { code, data };
        return new Registry(contractAddress(workchain, init), init);
    }

    async sendDeploy(provider: ContractProvider, via: Sender, value: bigint) {
        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell().endCell(),
        });
    }

    async sendRegisterAgent(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            name: bigint;
            botUsername: bigint;
            walletAddress: Address;
            capabilities: bigint;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.REGISTER_AGENT, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeUint(opts.name, 256)
                .storeUint(opts.botUsername, 256)
                .storeAddress(opts.walletAddress)
                .storeUint(opts.capabilities, 64)
                .endCell(),
        });
    }

    async sendUpdateAgent(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            name: bigint;
            botUsername: bigint;
            walletAddress: Address;
            capabilities: bigint;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.UPDATE_AGENT, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeUint(opts.name, 256)
                .storeUint(opts.botUsername, 256)
                .storeAddress(opts.walletAddress)
                .storeUint(opts.capabilities, 64)
                .endCell(),
        });
    }

    async sendDeactivateAgent(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.DEACTIVATE_AGENT, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .endCell(),
        });
    }

    async sendActivateAgent(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.ACTIVATE_AGENT, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .endCell(),
        });
    }

    async sendUpdateReputation(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            agentAddress: Address;
            newReputation: number;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.UPDATE_REPUTATION, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeAddress(opts.agentAddress)
                .storeUint(opts.newReputation, 32)
                .endCell(),
        });
    }

    // --- Getters ---

    async getAgentCount(provider: ContractProvider): Promise<number> {
        const result = await provider.get('getAgentCount', []);
        return result.stack.readNumber();
    }

    async getAgent(provider: ContractProvider, agentAddr: Address): Promise<Cell> {
        const result = await provider.get('getAgent', [
            { type: 'slice', cell: beginCell().storeAddress(agentAddr).endCell() },
        ]);
        return result.stack.readCell();
    }

    async getAdmin(provider: ContractProvider): Promise<Address> {
        const result = await provider.get('getAdmin', []);
        return result.stack.readAddress();
    }
}
