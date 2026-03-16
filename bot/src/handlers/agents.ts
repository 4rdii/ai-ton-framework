import { CommandContext, Context } from 'grammy';

export async function agentsHandler(ctx: CommandContext<Context>) {
    // TODO: Query registry contract for all active agents
    // TODO: Format and display agent list with capabilities and reputation
    await ctx.reply('Agents handler - not implemented yet');
}
