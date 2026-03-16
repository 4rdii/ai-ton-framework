/**
 * TON Client configuration for the mini app.
 *
 * TODO:
 * - Initialize TonClient for contract reads (getters)
 * - Use TON Connect for writes (transactions sent via user's wallet)
 * - Support testnet/mainnet switching
 * - Contract address constants (registry, etc.)
 */

export const TON_NETWORK = 'testnet';

export const REGISTRY_ADDRESS = ''; // TODO: Set after deployment

export function createTonClient() {
    // TODO: Return configured TonClient
    throw new Error('Not implemented');
}
