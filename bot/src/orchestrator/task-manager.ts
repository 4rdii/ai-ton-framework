import { Address } from '@ton/core';

/**
 * TaskManager — orchestrates the full task lifecycle.
 *
 * Flow:
 * 1. User submits task prompt
 * 2. Parse prompt into required capabilities
 * 3. Query registry for matching agents
 * 4. User approves agents + cost estimate
 * 5. Deploy AA wallet for this task
 * 6. User tops up AA wallet
 * 7. Create TG group with selected agents
 * 8. Create payment channels per agent
 * 9. Assign work to agents in the group
 * 10. Sign IOUs as agents report completion
 * 11. Close channels, notify user of results
 *
 * TODO:
 * - Task state machine (pending -> approved -> funded -> in_progress -> complete)
 * - Store task state (in-memory for MVP, database later)
 * - Map user chatId -> active tasks
 * - Map taskId -> AA wallet address, channel states, agent assignments
 */

export type TaskStatus = 'pending' | 'approved' | 'funded' | 'in_progress' | 'complete' | 'cancelled';

export interface Task {
    id: string;
    userChatId: number;
    prompt: string;
    status: TaskStatus;
    walletAddress?: Address;
    agents: Address[];
    channelIds: Map<string, number>;  // agentAddress -> channelId
    createdAt: number;
}

export class TaskManager {
    private tasks: Map<string, Task> = new Map();

    // TODO: Create a new task from user prompt
    createTask(userChatId: number, prompt: string): Task {
        throw new Error('Not implemented');
    }

    // TODO: Get active tasks for a user
    getUserTasks(userChatId: number): Task[] {
        throw new Error('Not implemented');
    }

    // TODO: Update task status
    updateStatus(taskId: string, status: TaskStatus): void {
        throw new Error('Not implemented');
    }
}
