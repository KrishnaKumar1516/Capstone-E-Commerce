# Capstone-E-Commerce

## Agentic SDLC agents

The repository includes a sequential, orchestrated SDLC workflow under [`.github/agents/`](.github/agents):

- `sdlc-orchestrator.agent.md`
- `requirements-agent.agent.md`
- `architecture-agent.agent.md`
- `design-review-agent.agent.md`
- `implementation-planning-agent.agent.md`
- `implementation-agent.agent.md`
- `review-agent.agent.md`
- `verify-agent.agent.md`
- `pull-request-agent.agent.md`

Select **SDLC Orchestrator** in VS Code Chat to start or resume a story workflow. The orchestrator controls stage transitions and writes workflow artifacts under `.azure/sdlc/<story-key>/`. Requirements, architecture, design review, and implementation planning require human approval before the next stage.