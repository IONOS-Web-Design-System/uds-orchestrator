---
description: "Set up or update the UDS design system in your Claude organization (from an export ZIP or the UDS source)"
allowed-tools: ["Bash", "Read", "Write", "Glob", "Grep"]
---

# /uds-design-system

Set up the UDS design system in the user's Claude organization, so Claude designs, decks and prototypes use UDS. Alternatively, update a UDS design system that is already there.

## Arguments

- `$ARGUMENTS` — optional path to a UDS design-system export ZIP. If it is empty, look for one in the current folder, then fall back to the UDS source, as the skill describes.

## Instructions

1. Read `skills/uds-design-system/SKILL.md` and follow it from section 1.
2. If `$ARGUMENTS` names a ZIP, use section 3 with that file.
3. Finish with the plain-language summary from section 5, including how to make UDS the team's default design system.
