import { Address, toNano } from '@ton/core';
import { AAWallet } from '../wrappers/AAWallet';
import { compile, NetworkProvider } from '@ton/blueprint';
import { mnemonicNew, mnemonicToPrivateKey } from '@ton/crypto';

export async function run(provider: NetworkProvider) {
    // Generate bot keypair (in production, load from env/config)
    const mnemonic = await mnemonicNew();
    const botKeypair = await mnemonicToPrivateKey(mnemonic);

    // Bot address should be provided (orchestrator's on-chain wallet)
    const botAddress = provider.sender().address!; // placeholder

    const aaWallet = provider.open(
        AAWallet.createFromConfig(
            {
                owner: provider.sender().address!,
                botAddress,
                botPubkey: botKeypair.publicKey,
                spendingCap: toNano('100'),
                periodDuration: 86400,
            },
            await compile('AAWallet')
        )
    );

    await aaWallet.sendDeploy(provider.sender(), toNano('0.05'));
    await provider.waitForDeploy(aaWallet.address);

    console.log('AA Wallet deployed at:', aaWallet.address.toString());
    console.log('Owner:', (await aaWallet.getOwner()).toString());
    console.log('Bot address:', (await aaWallet.getBotAddress()).toString());
    console.log('Bot mnemonic (SAVE THIS):', mnemonic.join(' '));
}
