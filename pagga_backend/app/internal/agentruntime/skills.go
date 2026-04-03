package agentruntime

import (
	_ "embed"
)

// Skill files are embedded at compile time so they work in Docker without filesystem access.
// To update a skill: edit the .md file and rebuild the binary — no code changes needed.
//
// Update cadence (from architecture doc):
//   - Regulatory changes: as they happen
//   - Filing fee changes: annually
//   - Best practices: monthly from customer feedback
//   - Error recovery: after each new edge case

//go:embed skills/formation-agent-SKILL.md
var formationAgentSkill string

//go:embed skills/legal-agent-SKILL.md
var legalAgentSkill string

//go:embed skills/cfo-agent-SKILL.md
var cfoAgentSkill string

// buildPromptWithSkill appends a SKILL.md to a system prompt.
// The skill is placed after the system prompt so it reads as:
// [Who I am + tools I have] → [Deep domain knowledge]
func buildPromptWithSkill(systemPrompt, skill string) string {
	if skill == "" {
		return systemPrompt
	}
	return systemPrompt + "\n\n---\n\n## Domain Knowledge\n\n" + skill
}
