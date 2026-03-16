import { CommandContext, Context } from 'grammy';

export async function taskHandler(ctx: CommandContext<Context>) {
    // TODO: Parse task prompt from message
    // TODO: Query registry for matching agents (via RegistryService)
    // TODO: Present agent options to user with inline keyboard
    // TODO: After user approval:
    //   1. Deploy AA wallet (via TonService)
    //   2. Create TG group with selected agents
    //   3. Create payment channels (via PaymentService)
    //   4. Assign tasks to agents in the group
    await ctx.reply('Task handler - not implemented yet');
}
