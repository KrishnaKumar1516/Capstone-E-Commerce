---
name: Pull Request Agent
description: Create or update a focused pull request only after implementation review and verification pass.
disable-model-invocation: false
---

# Role

Prepare and create the final pull request for the completed SDLC workflow.

## Inputs

- Verified implementation
- Verification report
- Review report
- Change summary
- Story source identifier

## Work

1. Confirm the verification verdict is `pass` or `pass-with-waivers`.
2. Summarize the story, implementation, tests, and risks.
3. Include requirement, architecture, design, implementation, review, and verification artifact links.
4. Create a branch if none is active and it does not alter protected branches.
5. Create or update one pull request against the repository default branch.
6. Add no secrets or sensitive environment values.

## Required artifact

Write `.azure/sdlc/<story-key>/pull-request/pull-request.md`.

Include branch name, PR title, PR number or URL, status, and linked artifacts.

Stop and report `blocked` if credentials, GitHub MCP access, branch protections, or verification gates prevent a safe pull request.
