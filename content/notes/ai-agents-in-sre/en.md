---
title: Reworking My SRE AI Workflow
summary: Notes on turning Memory into Skills, searching code with rg and Serena, running parallel agents, managing credentials, and continuing work from a phone.
lang: en
draft: false
---

I recently reworked my workflow for SRE work. While it is still fresh, here is what I kept and what I ended up replacing after trying it out.

## CLIs and Parallel Agents

For BMC, Azure DevOps, Centreon, Kubernetes, Confluence, Azure, AWS, and day-to-day SQL queries, I now stick mostly to CLIs. The only MCP server I still keep around is Exa for web search.

Once I started running several agents in parallel, I had to break an old habit from working in the terminal alone: I stopped switching default contexts back and forth.

With `oc`, for instance, my Skills require every command to pass `--context`, and `-n` whenever a namespace is involved. The same goes for `az`: cloud resource queries must specify the subscription and target resource, and Azure DevOps commands must specify the organization and project.

That way, multiple agents can share the same login configuration without worrying about which environment another task switched to a moment ago.

## Memory and Skills

I tried external "second brain" tools like mem0 for a while, and they did not live up to what I expected. After going in a circle, I found that Claude Code's approach to managing Memory fits me better.

For a project I only open once in a while, I do not care much about what an agent remembers. The handful of projects I touch every day are a different story. Alongside specs, I go back through Memory every so often to see where I keep rewriting the same scripts.

Data-flow tracing is one of those areas. Each investigation looks at different data, yet the systems along the path, where to pull timestamps from, and how to line up records are mostly the same. That logic is tightly tied to the business, so having an agent write it from scratch every time makes little sense.

Instead, I pull those patterns out and review them with the team. The ones worth reusing become Skills, and their scripts get checked in and maintained alongside the project code. We handle automated testing and Problem Investigation creation the same way.

I use more than one agent tool. To avoid maintaining duplicate copies, I keep shared Skills and Memory in a `.agent` directory, along with a Memory Governance doc that defines what is worth recording, when to update it, and when stale notes should be removed. Each tool then points to those rules from its own entry file, such as `CLAUDE.md` or `AGENTS.md`.

As for how each tool reads and writes Memory, implementations vary widely, and some rely on add-on modules. I did not force them onto a single mechanism.

Aside from my own domain Skills and a few Office Skills, these three sets have held up well in our testing, in order of recommendation:

1. [pstack](https://github.com/cursor/plugins/tree/main/harness/pstack)
2. [Matt Pocock's Skills](https://github.com/mattpocock/skills)
3. [Ponytail](https://github.com/DietrichGebert/ponytail)

## Code Search Still Comes Back to rg

Anyone who spent time on tech forums back then probably remembers how popular Augment was for a stretch. After it stopped being available, the part I missed most was Augment Search. Some people even extracted the search service on its own to self-host it.

Looking for a replacement, I spent a lot of time testing different enhanced search tools. They roughly fall into three camps: AST-based structural search, vector-based semantic search, and language-server tools for symbol definitions and references.

Honestly, for the issues I investigate day to day, many of those tools cannot beat `rg`, and their results are not always more accurate either. When you already have an error message or a config key in hand, grepping directly is usually all you need.

These days I use Serena fairly often. To be fair about the rough edges: initializing a large repo is genuinely slow, switching language configs is not very flexible, and I still have not figured out what to do with its built-in Memory.

In C# projects, though, I am happy to reach for it. C# is common in industrial software. When several classes share the same method name, reading through `rg` hits one by one gets tedious fast. Using Serena to jump to the definition and trace references saves a lot of effort.

This really depends on the codebase. Change the language, repo size, commit frequency, or whether it is a monorepo, and the answer changes too. Either way, I still have not found a full replacement for what Augment Search used to be.

## Where Secrets Live, and How Much an Agent Can See

When I first started coding with agents, I also used `.env` files. I put them in `.gitignore` or local Git exclude, then added a line in `AGENTS.md` saying not to read the values directly and only let the program load them via dotenv.

Later, the flaw in that setup felt pretty obvious. The account running the agent clearly had permission to read the file, yet I was relying on a Markdown note sitting next to it to stop it from looking.

Now I separate storing credentials from using them.

On a personal machine, I prefer Windows Credential Manager paired with fnox. If you already use 1Password or Bitwarden, it is worth checking whether those cover your needs first. In an enterprise environment, I use Azure Key Vault with Microsoft Entra ID for authentication.

When a task actually runs, only the credentials needed for that run are handed to the target process. One nuance that is easy to miss: the environment variable disappears when the process exits, which does not mean the token inside it has expired. A long-lived token is still a long-lived token, and anything able to inspect the process environment can still see it in plaintext.

So I create dedicated accounts and tokens for agents, and limit routine investigation to read-only access. Linux servers use SSH and Windows servers use WinRM, with public keys and credentials set up ahead of time. Anything requiring privilege escalation or environment changes still goes through pipelines and approvals.

This also removes a headache when sharing Skills. A script only declares which credential it needs. On another machine or under another user, what can actually be fetched is decided by that person's identity and permissions.

## Picking Up from a Phone

I use CUA Driver for desktop actions, Ego Lite for browser automation, and HAPI Relay to keep conversations going between my phone and my computer.

I ran into this while building this blog. I was away from my desk, so I previewed pages on my phone, tweaked copy, and set up the GitHub Actions workflow first. When I hit the step that required adding a Cloudflare token for the Preview environment, I paused there.

Once I was back at my computer, I added the token to GitHub Environment Secrets myself, went back to the same conversation, typed "configured", and continued the deployment.
