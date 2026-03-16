import { TonClient } from '@ton/ton';
import { Address, Cell } from '@ton/core';
import { KeyPair } from '@ton/crypto';

/**
 * TonService — handles all TON blockchain interactions.
 *
 * TODO:
 * - Initialize TonClient with API key (testnet/mainnet)
 * - Deploy AA wallet per task (compile code + create config + send deploy)
 * - Query contract state (balance, getters)
 * - Send messages to contracts
 * - Manage bot's own wallet for gas payments
 */
export class TonService {
    private client: TonClient;

    constructor(apiKey: string, network: 'mainnet' | 'testnet' = 'testnet') {
        const endpoint = network === 'mainnet'
            ? 'https://toncenter.com/api/v2/jsonRPC'
            : 'https://testnet.toncenter.com/api/v2/jsonRPC';

        this.client = new TonClient({ endpoint, apiKey });
    }

    // TODO: Deploy a new AA wallet for a user task
    async deployAAWallet(
        ownerAddress: Address,
        botAddress: Address,
        botPubkey: Buffer,
        spendingCap: bigint,
        periodDuration: number
    ): Promise<Address> {
        throw new Error('Not implemented');
    }

    // TODO: Get contract balance
    async getBalance(address: Address): Promise<bigint> {
        throw new Error('Not implemented');
    }

    // TODO: Send internal message from bot wallet
    async sendMessage(to: Address, value: bigint, body: Cell): Promise<void> {
        throw new Error('Not implemented');
    }
}
