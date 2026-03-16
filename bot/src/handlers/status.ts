import { CommandContext, Context } from 'grammy';

export async function statusHandler(ctx: CommandContext<Context>) {
    // TODO: Look up user's active tasks
    // TODO: Query AA wallet for channel states
    // TODO: Display task progress and payment status
    await ctx.reply('Status handler - not implemented yet');
}
