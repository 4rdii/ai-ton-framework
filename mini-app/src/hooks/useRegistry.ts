/**
 * useRegistry — React hook for querying the agent registry contract.
 *
 * TODO:
 * - Use @ton/ton TonClient to call registry getters
 * - getAgentCount()
 * - getAgent(address) -> parse AgentRecord from cell
 * - Cache results with React state
 * - Provide loading/error states
 */

export function useRegistry() {
    // TODO: Implement registry queries
    return {
        agents: [],
        agentCount: 0,
        loading: false,
        error: null,
        fetchAgent: async (_address: string) => {},
    };
}
