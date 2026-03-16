import { Address } from '@ton/core';
import { TonService } from './ton.service';

/**
 * RegistryService — queries the on-chain agent registry.
 *
 * TODO:
 * - Query agent by address (getAgent getter)
 * - Get total agent count
 * - Query agents by capability bitmask (iterate map off-chain or add getter)
 * - Rank agents by reputation
 * - Cache agent data with TTL
 */

export interface AgentInfo {
    address: Address;
    name: string;
    botUsername: string;
    reputation: number;
    walletAddress: Address;
    capabilities: bigint;
    isActive: boolean;
}

export class RegistryService {
    constructor(
        private tonService: TonService,
        private registryAddress: Address
    ) {}

    // TODO: Get a single agent's info
    async getAgent(agentAddress: Address): Promise<AgentInfo> {
        throw new Error('Not implemented');
    }

    // TODO: Find agents matching required capabilities
    async findAgentsByCapabilities(requiredCaps: bigint): Promise<AgentInfo[]> {
        throw new Error('Not implemented');
    }

    // TODO: Get all active agents sorted by reputation
    async getTopAgents(limit: number = 10): Promise<AgentInfo[]> {
        throw new Error('Not implemented');
    }
}
