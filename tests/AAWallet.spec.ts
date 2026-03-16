import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Cell, toNano } from '@ton/core';
import { AAWallet } from '../wrappers/AAWallet';
import { KeyPair, mnemonicNew, mnemonicToPrivateKey } from '@ton/crypto';
import '@ton/test-utils';
import { compile } from '@ton/blueprint';

describe('AAWallet', () => {
    let code: Cell;

    beforeAll(async () => {
        code = await compile('AAWallet');
    });

    let blockchain: Blockchain;
    let owner: SandboxContract<TreasuryContract>;
    let bot: SandboxContract<TreasuryContract>;
    let aaWallet: SandboxContract<AAWallet>;
    let botKeypair: KeyPair;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        owner = await blockchain.treasury('owner');
        bot = await blockchain.treasury('bot');

        // Generate bot keypair for IOU signing
        const mnemonic = await mnemonicNew();
        botKeypair = await mnemonicToPrivateKey(mnemonic);

        aaWallet = blockchain.openContract(
            AAWallet.createFromConfig(
                {
                    owner: owner.address,
                    botAddress: bot.address,
                    botPubkey: botKeypair.publicKey,
                    spendingCap: toNano('10'),
                    periodDuration: 86400,
                },
                code
            )
        );

        const deployResult = await aaWallet.sendDeploy(owner.getSender(), toNano('0.05'));
        expect(deployResult.transactions).toHaveTransaction({
            from: owner.address,
            to: aaWallet.address,
            deploy: true,
            success: true,
        });

        // Top up the wallet with 20 TON
        await aaWallet.sendTopUp(owner.getSender(), {
            value: toNano('20'),
        });
    });

    // ===== DEPLOYMENT =====

    it('should deploy with correct roles', async () => {
        const ownerAddr = await aaWallet.getOwner();
        expect(ownerAddr.equals(owner.address)).toBe(true);

        const botAddr = await aaWallet.getBotAddress();
        expect(botAddr.equals(bot.address)).toBe(true);
    });

    // ===== OWNER ACTIONS =====

    it('owner should transfer within spending cap', async () => {
        const recipient = await blockchain.treasury('recipient');

        const result = await aaWallet.sendTransfer(owner.getSender(), {
            value: toNano('0.05'),
            dest: recipient.address,
            amount: toNano('5'),
        });

        expect(result.transactions).toHaveTransaction({
            from: owner.address,
            to: aaWallet.address,
            success: true,
        });
    });

    it('owner should be rejected when exceeding spending cap', async () => {
        const recipient = await blockchain.treasury('recipient');

        const result = await aaWallet.sendTransfer(owner.getSender(), {
            value: toNano('0.05'),
            dest: recipient.address,
            amount: toNano('15'),
        });

        expect(result.transactions).toHaveTransaction({
            from: owner.address,
            to: aaWallet.address,
            success: false,
            exitCode: 402,
        });
    });

    it('owner should withdraw funds', async () => {
        const result = await aaWallet.sendWithdraw(owner.getSender(), {
            value: toNano('0.05'),
            amount: toNano('5'),
        });

        expect(result.transactions).toHaveTransaction({
            from: owner.address,
            to: aaWallet.address,
            success: true,
        });

        // Should send ~5 TON back to owner (minus gas fees)
        expect(result.transactions).toHaveTransaction({
            from: aaWallet.address,
            to: owner.address,
            success: true,
        });
    });

    it('owner should withdraw all funds (amount=0)', async () => {
        const result = await aaWallet.sendWithdraw(owner.getSender(), {
            value: toNano('0.05'),
            amount: 0n,
        });

        expect(result.transactions).toHaveTransaction({
            from: owner.address,
            to: aaWallet.address,
            success: true,
        });

        // Should send funds back to owner
        expect(result.transactions).toHaveTransaction({
            from: aaWallet.address,
            to: owner.address,
        });
    });

    it('owner should update spending cap', async () => {
        const result = await aaWallet.sendUpdateCap(owner.getSender(), {
            value: toNano('0.05'),
            newCap: toNano('50'),
            newPeriodDuration: 3600,
        });

        expect(result.transactions).toHaveTransaction({
            from: owner.address,
            to: aaWallet.address,
            success: true,
        });

        const info = await aaWallet.getSpendingInfo();
        expect(info.spendingCap).toBe(toNano('50'));
    });

    it('owner should force-close a channel', async () => {
        const agent = await blockchain.treasury('agent1');

        // Bot creates channel first
        await aaWallet.sendCreateChannel(bot.getSender(), {
            value: toNano('0.05'),
            agentAddress: agent.address,
            allocatedAmount: toNano('5'),
        });

        // Owner force-closes
        const result = await aaWallet.sendForceCloseChannel(owner.getSender(), {
            value: toNano('0.05'),
            channelId: 0,
        });

        expect(result.transactions).toHaveTransaction({
            from: owner.address,
            to: aaWallet.address,
            success: true,
        });
    });

    // ===== BOT ACTIONS =====

    it('bot should create a payment channel', async () => {
        const agent = await blockchain.treasury('agent1');

        const result = await aaWallet.sendCreateChannel(bot.getSender(), {
            value: toNano('0.05'),
            agentAddress: agent.address,
            allocatedAmount: toNano('5'),
        });

        expect(result.transactions).toHaveTransaction({
            from: bot.address,
            to: aaWallet.address,
            success: true,
        });

        const nextId = await aaWallet.getNextChannelId();
        expect(nextId).toBe(1);
    });

    it('owner should NOT be able to create channels', async () => {
        const agent = await blockchain.treasury('agent1');

        const result = await aaWallet.sendCreateChannel(owner.getSender(), {
            value: toNano('0.05'),
            agentAddress: agent.address,
            allocatedAmount: toNano('5'),
        });

        expect(result.transactions).toHaveTransaction({
            from: owner.address,
            to: aaWallet.address,
            success: false,
            exitCode: 401,
        });
    });

    // ===== AGENT ACTIONS =====

    it('agent should close channel with valid bot IOU', async () => {
        const agent = await blockchain.treasury('agent1');

        // Bot creates channel
        await aaWallet.sendCreateChannel(bot.getSender(), {
            value: toNano('0.05'),
            agentAddress: agent.address,
            allocatedAmount: toNano('5'),
        });

        // Bot signs IOU for 3 TON
        const channelId = 0;
        const amount = toNano('3');
        const nonce = 1;
        const signature = AAWallet.signIOU(botKeypair, channelId, amount, nonce);

        // Agent closes channel
        const result = await aaWallet.sendCloseChannel(agent.getSender(), {
            value: toNano('0.05'),
            channelId,
            amount,
            nonce,
            signature,
        });

        expect(result.transactions).toHaveTransaction({
            from: agent.address,
            to: aaWallet.address,
            success: true,
        });

        // Agent should receive ~3 TON (minus gas fees)
        expect(result.transactions).toHaveTransaction({
            from: aaWallet.address,
            to: agent.address,
            success: true,
        });
    });

    it('agent should reject IOU with wrong signature', async () => {
        const agent = await blockchain.treasury('agent1');

        // Bot creates channel
        await aaWallet.sendCreateChannel(bot.getSender(), {
            value: toNano('0.05'),
            agentAddress: agent.address,
            allocatedAmount: toNano('5'),
        });

        // Generate a DIFFERENT keypair (not the bot's)
        const fakeMnemonic = await mnemonicNew();
        const fakeKeypair = await mnemonicToPrivateKey(fakeMnemonic);
        const fakeSignature = AAWallet.signIOU(fakeKeypair, 0, toNano('3'), 1);

        const result = await aaWallet.sendCloseChannel(agent.getSender(), {
            value: toNano('0.05'),
            channelId: 0,
            amount: toNano('3'),
            nonce: 1,
            signature: fakeSignature,
        });

        expect(result.transactions).toHaveTransaction({
            from: agent.address,
            to: aaWallet.address,
            success: false,
            exitCode: 408,
        });
    });

    // ===== ROLE ENFORCEMENT =====

    it('bot should NOT be able to transfer', async () => {
        const recipient = await blockchain.treasury('recipient');

        const result = await aaWallet.sendTransfer(bot.getSender(), {
            value: toNano('0.05'),
            dest: recipient.address,
            amount: toNano('1'),
        });

        expect(result.transactions).toHaveTransaction({
            from: bot.address,
            to: aaWallet.address,
            success: false,
            exitCode: 401,
        });
    });

    it('bot should NOT be able to withdraw', async () => {
        const result = await aaWallet.sendWithdraw(bot.getSender(), {
            value: toNano('0.05'),
            amount: toNano('5'),
        });

        expect(result.transactions).toHaveTransaction({
            from: bot.address,
            to: aaWallet.address,
            success: false,
            exitCode: 401,
        });
    });

    it('random address should NOT be able to do anything', async () => {
        const attacker = await blockchain.treasury('attacker');

        const result = await aaWallet.sendTransfer(attacker.getSender(), {
            value: toNano('0.05'),
            dest: attacker.address,
            amount: toNano('1'),
        });

        expect(result.transactions).toHaveTransaction({
            from: attacker.address,
            to: aaWallet.address,
            success: false,
            exitCode: 401,
        });
    });
});
