/**
 * IOUTracker — tracks off-chain IOU state per channel.
 *
 * Each time the bot signs an IOU for an agent, the tracker
 * increments the nonce and cumulative amount. The agent can
 * submit the latest IOU on-chain at any time to claim funds.
 *
 * TODO:
 * - Store IOU state per channelId (amount, nonce)
 * - Persist to disk/db for crash recovery
 * - Provide latest IOU data to agent when requested
 */

export interface IOUState {
    channelId: number;
    cumulativeAmount: bigint;
    nonce: number;
    lastSignature: Buffer;
}

export class IOUTracker {
    private states: Map<number, IOUState> = new Map();

    // TODO: Initialize tracker for a new channel
    initChannel(channelId: number): void {
        throw new Error('Not implemented');
    }

    // TODO: Record a new IOU signature
    recordIOU(channelId: number, amount: bigint, nonce: number, signature: Buffer): void {
        throw new Error('Not implemented');
    }

    // TODO: Get latest IOU for a channel
    getLatest(channelId: number): IOUState | undefined {
        return this.states.get(channelId);
    }
}
