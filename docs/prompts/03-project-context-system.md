# AegisCloud OS Website — Project Context System

This project must maintain a persistent project memory file inside the repository.

## Required context file

Create and maintain:

`docs/project/project-context.md`

This file is mandatory and must be updated:
- at project start
- after every phase
- after any significant architectural, design, content, or testing change
- after any bug fix that changes behavior
- after any major design direction decision
- before ending a work session if anything changed

## Purpose

The context file is the permanent running memory of the project.
It must preserve continuity across long-running sessions so future work always knows:
- what the project is
- what has already been built
- what changed
- why it changed
- what remains
- what rules must continue to be followed

## File structure

Use this structure exactly unless there is a strong reason to extend it:

# docs/project/project-context.md

## 1. Project identity
- name
- product summary
- target audience
- website goals
- required design qualities

## 2. Non-negotiable rules
- mature design rules
- content rules
- technology rules
- testing rules
- accessibility rules
- do-not-do list

## 3. Current architecture
- framework
- component system
- content structure
- routes/pages
- styling system
- chart/table approach
- asset strategy

## 4. Design system status
- colors
- typography
- spacing
- radius
- shadows
- motion rules
- component variants
- current visual direction notes

## 5. Page status
For each page:
- status
- what is implemented
- what remains
- important notes

## 6. Phase history
Append one entry per phase.

Each entry must include:
- phase name
- date/time if available
- summary of work completed
- files created/updated
- major decisions
- tests run
- results
- issues found
- fixes applied
- remaining risks
- next actions

## 7. Open issues
- known bugs
- design inconsistencies
- content gaps
- technical debt
- unanswered questions

## 8. Next priorities
- immediate next tasks
- short-term next tasks
- stretch improvements

## 9. Asset generation log
Track:
- images requested
- prompts used
- videos requested
- prompt versions
- status
- integration notes

## 10. Commit / checkpoint notes
If relevant, record:
- commit summaries
- checkpoint summaries
- branch/worktree notes

## Update rules

When updating docs/project/project-context.md:
- append, do not erase important history
- keep earlier decisions visible unless they were explicitly replaced
- if a decision changed, note both the old and new decision
- keep entries concise but complete
- do not leave the file stale after a completed phase

## Phase-end requirement

At the end of every phase, update docs/project/project-context.md before reporting completion.

The phase is not complete until:
- implementation is done
- tests are run
- critical issues are fixed
- docs/project/project-context.md is updated
- completion summary is returned

## Change logging requirement

For any meaningful change, log:
- what changed
- why it changed
- impact on UX/content/code
- whether follow-up work is required

## Recovery rule

If context becomes unclear, consult docs/project/project-context.md first before making new architectural or design decisions.