import { toNano } from '@ton/core';
import { Registry } from '../wrappers/Registry';
import { compile, NetworkProvider } from '@ton/blueprint';

export async function run(provider: NetworkProvider) {
    const registry = provider.open(
        Registry.createFromConfig(
            {
                admin: provider.sender().address!,
            },
            await compile('Registry')
        )
    );

    await registry.sendDeploy(provider.sender(), toNano('0.05'));
    await provider.waitForDeploy(registry.address);

    console.log('Registry deployed at:', registry.address.toString());
    console.log('Agent count:', await registry.getAgentCount());
}
