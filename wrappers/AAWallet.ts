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
import { sign, KeyPair } from '@ton/crypto';

export type AAWalletConfig = {
    owner: Address;           // user's wallet
    botAddress: Address;      // orchestrator bot's on-chain address
    botPubkey: Buffer;        // bot's public key for IOU signing (32 bytes)
    spendingCap: bigint;
    periodDuration: number;   // in seconds
};

export function aaWalletConfigToCell(config: AAWalletConfig): Cell {
    // SpendingData ref cell
    const spendingCell = beginCell()
        .storeCoins(config.spendingCap)
        .storeCoins(0)                        // spentAmount
        .storeUint(0, 64)                     // periodStart
        .storeUint(config.periodDuration, 32)
        .storeDict(null)                      // empty channels dict
        .storeUint(0, 32)                     // nextChannelId
        .endCell();

    // Root cell: roles + seqno + ref to spending
    return beginCell()
        .storeAddress(config.owner)
        .storeAddress(config.botAddress)
        .storeBuffer(config.botPubkey, 32)    // 256 bits
        .storeUint(0, 32)                     // seqno
        .storeRef(spendingCell)               // Cell<SpendingData>
        .endCell();
}

export const Opcodes = {
    // Owner-only
    TRANSFER: 0x20000001,
    UPDATE_CAP: 0x20000005,
    FORCE_CLOSE_CHANNEL: 0x20000006,
    WITHDRAW: 0x20000007,
    // Bot-only
    CREATE_CHANNEL: 0x20000002,
    // Agent
    CLOSE_CHANNEL: 0x20000003,
    // Anyone
    TOP_UP: 0x20000004,
};

export class AAWallet implements Contract {
    abi: ContractABI = { name: 'AAWallet' };

    constructor(
        readonly address: Address,
        readonly init?: { code: Cell; data: Cell }
    ) {}

    static createFromAddress(address: Address) {
        return new AAWallet(address);
    }

    static createFromConfig(config: AAWalletConfig, code: Cell, workchain = 0) {
        const data = aaWalletConfigToCell(config);
        const init = { code, data };
        return new AAWallet(contractAddress(workchain, init), init);
    }

    async sendDeploy(provider: ContractProvider, via: Sender, value: bigint) {
        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell().endCell(),
        });
    }

    // --- Owner-only ---

    async sendTransfer(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            dest: Address;
            amount: bigint;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.TRANSFER, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeAddress(opts.dest)
                .storeCoins(opts.amount)
                .endCell(),
        });
    }

    async sendUpdateCap(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            newCap: bigint;
            newPeriodDuration: number;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.UPDATE_CAP, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeCoins(opts.newCap)
                .storeUint(opts.newPeriodDuration, 32)
                .endCell(),
        });
    }

    async sendForceCloseChannel(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            channelId: number;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.FORCE_CLOSE_CHANNEL, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeUint(opts.channelId, 32)
                .endCell(),
        });
    }

    async sendWithdraw(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            amount: bigint;     // 0 = withdraw all
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.WITHDRAW, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeCoins(opts.amount)
                .endCell(),
        });
    }

    // --- Bot-only ---

    async sendCreateChannel(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            agentAddress: Address;
            allocatedAmount: bigint;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.CREATE_CHANNEL, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeAddress(opts.agentAddress)
                .storeCoins(opts.allocatedAmount)
                .endCell(),
        });
    }

    // --- Agent ---

    async sendCloseChannel(
        provider: ContractProvider,
        via: Sender,
        opts: {
            value: bigint;
            queryID?: number;
            channelId: number;
            amount: bigint;
            nonce: number;
            signature: Buffer;
        }
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.CLOSE_CHANNEL, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeUint(opts.channelId, 32)
                .storeCoins(opts.amount)
                .storeUint(opts.nonce, 32)
                .storeBuffer(opts.signature, 64) // 512 bits
                .endCell(),
        });
    }

    // --- Anyone ---

    async sendTopUp(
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
                .storeUint(Opcodes.TOP_UP, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .endCell(),
        });
    }

    // --- Off-chain IOU Signing (by bot) ---

    static signIOU(
        keypair: KeyPair,
        channelId: number,
        amount: bigint,
        nonce: number
    ): Buffer {
        const dataCell = beginCell()
            .storeUint(channelId, 32)
            .storeCoins(amount)
            .storeUint(nonce, 32)
            .endCell();

        const hash = dataCell.hash();
        return sign(hash, keypair.secretKey);
    }

    // --- Getters ---

    async getBalance(provider: ContractProvider): Promise<bigint> {
        const result = await provider.get('balance', []);
        return result.stack.readBigNumber();
    }

    async getSeqno(provider: ContractProvider): Promise<number> {
        const result = await provider.get('seqno', []);
        return result.stack.readNumber();
    }

    async getOwner(provider: ContractProvider): Promise<Address> {
        const result = await provider.get('owner', []);
        return result.stack.readAddress();
    }

    async getBotAddress(provider: ContractProvider): Promise<Address> {
        const result = await provider.get('botAddress', []);
        return result.stack.readAddress();
    }

    async getSpendingInfo(provider: ContractProvider) {
        const result = await provider.get('spendingInfo', []);
        return {
            spendingCap: result.stack.readBigNumber(),
            spentAmount: result.stack.readBigNumber(),
            periodStart: result.stack.readBigNumber(),
            periodDuration: result.stack.readBigNumber(),
        };
    }

    async getChannel(provider: ContractProvider, channelId: number): Promise<Cell> {
        const result = await provider.get('getChannel', [
            { type: 'int', value: BigInt(channelId) },
        ]);
        return result.stack.readCell();
    }

    async getNextChannelId(provider: ContractProvider): Promise<number> {
        const result = await provider.get('nextChannelId', []);
        return result.stack.readNumber();
    }
}
