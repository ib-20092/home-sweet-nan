# Home Sweet Nan

![An ugly Christmas jumper next to a letter from Nan](screenshot.png)

A personal agent that is your nan. She lives on a [Sprite](https://sprites.dev), reads your GitHub through the Sprites GitHub connector, and knits your week into a horrible jumper.

Each day is a band. Pushes make snowflakes, a merged pull request earns a reindeer with a pompom nose, and work after midnight gets you owls. Every issue or pull request you've ignored for two weeks is a hole, held together with a safety pin. Click a hole to go to the thing you've been avoiding.

Then she writes you a letter, and offers to sort a few things out.

## What makes her an agent

- **She checks on you herself.** She looks again every six hours while the Sprite is awake, and when it wakes up if her last look is old.
- **She decides what is worth nagging about.** Claude Code on the Sprite reads the week and picks up to three chores: a comment on a neglected item, or a new issue.
- **She can act.** Say yes and she posts it through the connector. She never posts without a yes.
- **She remembers.** Tell her you're away until Monday and she keeps it in mind. You can make her forget.

## Run it

Try the sample jumper anywhere with Node 20 or later. It needs no account:

```sh
npm run demo
```

For your own, inside a Sprite:

1. Add the GitHub connector in the Sprites dashboard and allow this Sprite to use it.
2. Install and sign in to Claude Code. Without it Nan still knits, but uses stock phrases.
3. Clone this repository and start her as a service:

```sh
sprite-env service register nan --port 8080 --protocol http --cwd /home/sprite/nan -- npm start
```

Her log prints the ending of your private link, `/#key=...`. Add it to your Sprite's address.

| Setting | What it does | Default |
| --- | --- | --- |
| `NAN_TZ` | Time zone for days and owls | `Europe/London` |
| `NAN_SHOW_PRIVATE` | `count` knits private work in without naming it, `1` includes private repositories in full | off |
| `NAN_KEY` | Your own key instead of a random one | random |
| `NAN_GITHUB_GATEWAY` | Connector address, if Nan can't find it | found automatically |

## Keeping Nan sensible

- There is no GitHub token in the code or on the Sprite. The connector adds it.
- Issue titles can be written by strangers, so the model gets no tools and can only return text. The server drops any chore that isn't in one of your own repositories, or that comments on something that isn't open and neglected.
- If you make the Sprite public, visitors see the jumper and the letter. Only your key can approve chores, talk to Nan or read what she remembers.
- Private work is left out unless you turn it on.

## Test

```sh
npm test
```

MIT licence. Built with Claude during Hack-mas 2026.
