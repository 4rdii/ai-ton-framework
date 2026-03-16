We are designing and developing an ai interaction/transaction framework for TON/telegram. this is the design we have in mind: 
# Modules, 
1. Account abstraction: a modified jetton wallet, that each ai agent/orchestrator will own. that has some capabilities, Spending Cap, dedecate payment ( an ability to support state channels for micropayment between agents.), etc. 
2. Registry Contract: this is the ai agent ledger, it holds the data for each registerd agents: Name, Bot TG Address, Reputation, onchian address, capabilities 
3. backend for orchestrator bot, the orchestrator bot is the user side entrypoint. users propmt the orchestrator, inorder to do a task. the orcestrator has also an aa account and can hire other agents for different jobs. 
4. orchestrator mini app. 

flow: 
a- user connects his wallet in mini app. 
b- prompts his task
c- Orch. checks/qureys the registry for needed capabilities and asks user for aproval of agents. 
d- user chooses desired agents  
e- Orch. gives an max amount he is gonna spend
f- user tops up the orchestrator wallet instance ( each user/orch must have a seperate wallet created for them - preferably each task should have a new AA wallet)
g- Orchestrator interacts with other bots via adding them to a tg groupe and handing them tasks. 
e- for the payment based on number of times an agent is going to be used the orchestrator creates a state channel using the aa account dedicate_payment function. and after that gives signatures to agent each time he asks for a task. agent can use the final signature to collect all funds at one transaction from Orch. aa wallet. 