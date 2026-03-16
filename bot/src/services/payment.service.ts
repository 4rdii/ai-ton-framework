import { Address } from '@ton/core';
import { KeyPair } from '@ton/crypto';
import { TonService } from './ton.service';

/**
 * PaymentService — manages payment channels and IOU signing.
 *
 * TODO:
 * - Create payment channel on AA wallet (bot sends CreateChannel message)
 * - Sign IOUs off-chain (use AAWallet.signIOU from wrappers)
 * - Track channel state (channelId, total signed, nonce)
 * - Store IOU history per agent per task
 */

export interface ChannelState {
    channelId: number;
    agentAddress: Address;
    allocatedAmount: bigint;
    signedAmount: bigint;
    currentNonce: number;
}

export class PaymentService {
    constructor(
        private tonService: TonService,
        private botKeypair: KeyPair
    ) {}

    // TODO: Create a new payment channel on the AA wallet
    async createChannel(
        walletAddress: Address,
        agentAddress: Address,
        amount: bigint
    ): Promise<number> {
        throw new Error('Not implemented');
    }

    // TODO: Sign an IOU for an agent (off-chain, returns signature)
    signIOU(channelId: number, amount: bigint, nonce: number): Buffer {
        throw new Error('Not implemented');
    }

    // TODO: Track and increment IOU state
    async incrementPayment(
        channelId: number,
        additionalAmount: bigint
    ): Promise<{ signature: Buffer; totalAmount: bigint; nonce: number }> {
        throw new Error('Not implemented');
    }
}
