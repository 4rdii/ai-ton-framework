import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { Cell, toNano, beginCell } from '@ton/core';
import { Registry, Capabilities } from '../wrappers/Registry';
import '@ton/test-utils';
import { compile } from '@ton/blueprint';

describe('Registry', () => {
    let code: Cell;

    beforeAll(async () => {
        code = await compile('Registry');
    });

    let blockchain: Blockchain;
    let admin: SandboxContract<TreasuryContract>;
    let registry: SandboxContract<Registry>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();
        admin = await blockchain.treasury('admin');

        registry = blockchain.openContract(
            Registry.createFromConfig(
                { admin: admin.address },
                code
            )
        );

        const deployResult = await registry.sendDeploy(admin.getSender(), toNano('0.05'));
        expect(deployResult.transactions).toHaveTransaction({
            from: admin.address,
            to: registry.address,
            deploy: true,
            success: true,
        });
    });

    it('should deploy', async () => {
        const count = await registry.getAgentCount();
        expect(count).toBe(0);

        const adminAddr = await registry.getAdmin();
        expect(adminAddr.equals(admin.address)).toBe(true);
    });

    it('should register an agent', async () => {
        const agent = await blockchain.treasury('agent1');
        const agentWallet = await blockchain.treasury('agentWallet1');

        const name = BigInt('0x' + Buffer.from('TestAgent').toString('hex'));
        const botUsername = BigInt('0x' + Buffer.from('test_bot').toString('hex'));
        const caps = Capabilities.TEXT_GENERATION | Capabilities.CODE_GENERATION;

        const result = await registry.sendRegisterAgent(agent.getSender(), {
            value: toNano('0.05'),
            name,
            botUsername,
            walletAddress: agentWallet.address,
            capabilities: caps,
        });

        expect(result.transactions).toHaveTransaction({
            from: agent.address,
            to: registry.address,
            success: true,
        });

        const count = await registry.getAgentCount();
        expect(count).toBe(1);
    });

    it('should deactivate and activate an agent', async () => {
        const agent = await blockchain.treasury('agent1');
        const agentWallet = await blockchain.treasury('agentWallet1');

        // Register first
        await registry.sendRegisterAgent(agent.getSender(), {
            value: toNano('0.05'),
            name: 1n,
            botUsername: 2n,
            walletAddress: agentWallet.address,
            capabilities: Capabilities.TEXT_GENERATION,
        });

        // Deactivate
        const deactResult = await registry.sendDeactivateAgent(agent.getSender(), {
            value: toNano('0.05'),
        });

        expect(deactResult.transactions).toHaveTransaction({
            from: agent.address,
            to: registry.address,
            success: true,
        });

        // Activate
        const actResult = await registry.sendActivateAgent(agent.getSender(), {
            value: toNano('0.05'),
        });

        expect(actResult.transactions).toHaveTransaction({
            from: agent.address,
            to: registry.address,
            success: true,
        });
    });

    it('should update reputation (admin only)', async () => {
        const agent = await blockchain.treasury('agent1');
        const agentWallet = await blockchain.treasury('agentWallet1');

        // Register
        await registry.sendRegisterAgent(agent.getSender(), {
            value: toNano('0.05'),
            name: 1n,
            botUsername: 2n,
            walletAddress: agentWallet.address,
            capabilities: Capabilities.TEXT_GENERATION,
        });

        // Admin updates reputation
        const result = await registry.sendUpdateReputation(admin.getSender(), {
            value: toNano('0.05'),
            agentAddress: agent.address,
            newReputation: 9000,
        });

        expect(result.transactions).toHaveTransaction({
            from: admin.address,
            to: registry.address,
            success: true,
        });
    });

    it('should reject reputation update from non-admin', async () => {
        const agent = await blockchain.treasury('agent1');
        const agentWallet = await blockchain.treasury('agentWallet1');
        const nonAdmin = await blockchain.treasury('nonAdmin');

        // Register
        await registry.sendRegisterAgent(agent.getSender(), {
            value: toNano('0.05'),
            name: 1n,
            botUsername: 2n,
            walletAddress: agentWallet.address,
            capabilities: Capabilities.TEXT_GENERATION,
        });

        // Non-admin tries to update reputation
        const result = await registry.sendUpdateReputation(nonAdmin.getSender(), {
            value: toNano('0.05'),
            agentAddress: agent.address,
            newReputation: 9000,
        });

        expect(result.transactions).toHaveTransaction({
            from: nonAdmin.address,
            to: registry.address,
            success: false,
            exitCode: 401,
        });
    });
});
