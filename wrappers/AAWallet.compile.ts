import { CompilerConfig } from '@ton/blueprint';

export const compile: CompilerConfig = {
    lang: 'tolk',
    entrypoint: 'contracts/aa_wallet.tolk',
    withStackComments: true,
    withSrcLineComments: true,
    experimentalOptions: '',
};
