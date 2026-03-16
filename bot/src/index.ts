import { Bot } from 'grammy';
import dotenv from 'dotenv';
import { startHandler } from './handlers/start';
import { taskHandler } from './handlers/task';
import { statusHandler } from './handlers/status';
import { agentsHandler } from './handlers/agents';

dotenv.config();

const bot = new Bot(process.env.BOT_TOKEN!);

// Command handlers
bot.command('start', startHandler);
bot.command('task', taskHandler);
bot.command('status', statusHandler);
bot.command('agents', agentsHandler);

// TODO: Message handler for in-group agent communication
// bot.on('message', groupMessageHandler);

bot.start();
console.log('Bot started');
