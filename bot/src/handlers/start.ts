import { CommandContext, Context } from 'grammy';

export async function startHandler(ctx: CommandContext<Context>) {
    // TODO: Welcome message with mini app link
    // TODO: Check if user has an existing session/wallet
    await ctx.reply('Welcome to AI-TON Orchestrator! Use the mini app to get started.');
}
