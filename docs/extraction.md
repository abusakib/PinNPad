# AI extraction

Extraction turns the datasheet into the values PinNPad needs: pin list, package family and
dimensions, land pattern, symbol layout and part parameters. You choose how in the
**Extraction** box of the toolbar.

| Mode | Account | Extra cost | Reads drawings | Privacy |
|---|---|---|---|---|
| **Claude Code** | Claude subscription (Pro or higher) | none beyond the subscription | yes | datasheet is sent to Anthropic |
| **ChatGPT (Codex CLI)** | ChatGPT account | none beyond the plan | yes | datasheet is sent to OpenAI |
| **Copy prompt** | any claude.ai or chatgpt.com account | none | yes (attach the PDF) | you decide what you paste |
| **Claude API key** | Anthropic Console key | pay per use | yes | sent to Anthropic |
| **Offline** | none | none | no, text tables only | nothing leaves your PC |

Usage counts against the limits of your plan. A typical datasheet takes 1 to 3 minutes.

## How it works

1. Studio extracts the text of every page and scores the pages to find the pin table,
   the package drawing, the recommended land pattern and the block diagram.
2. For **Claude Code** and **Codex CLI**, Studio writes the full text (with page markers) and
   an image of every page into a temporary folder and runs the command-line tool in the
   background, read-only, with a prompt that describes the JSON it must return.
   The tool searches the text, looks at the drawings and answers with one JSON object.
3. Studio checks the JSON, fills in all fields and builds the part. Pages used and values
   that were not found are listed under **Checks**.

The prompt (and the JSON schema) is the same for every mode. With **Copy prompt** you can see it:
paste it together with the PDF into a chat and paste the answer back into the box.

## Setting up Claude Code or Codex

Do it in the installer, or later in Studio: **Settings › AI connections**.

| Button | What happens |
|---|---|
| **Install** | A PowerShell window installs the tool from its official source, then opens the sign-in |
| **Sign in** | Opens the sign-in again (for example after signing out, or with another account) |

- **Claude Code**: Anthropic's official installer (`claude.ai/install.ps1`). Then `claude` starts and
  opens the browser: sign in with your Claude Pro or Max account, then type `/exit`.
- **Codex**: OpenAI's official installer when PowerShell 7 is present; otherwise the official Windows
  release from github.com/openai/codex, installed to `%LOCALAPPDATA%\Programs\Codex`. Then
  `codex login` opens the browser: sign in with your ChatGPT account.

No Node.js, npm, PowerShell 7 or administrator rights are needed. Each person signs in with their
own account on Anthropic's or OpenAI's own page; PinNPad never sees passwords. The note under
**Extraction** shows *Claude Code found* / *Codex CLI found* when they are ready; the *AI connections*
window checks every few seconds and shows ✓ Installed by itself.

Manual install, if you prefer (PowerShell):

```
irm https://claude.ai/install.ps1 | iex      # then: claude
irm https://chatgpt.com/codex/install.ps1 | iex   # needs PowerShell 7; then: codex login
```

## Claude Code

Studio runs `claude -p` in the background with read-only tools (Read, Grep, Glob) on a temporary
folder that holds the datasheet text and page images. No window opens.

## ChatGPT (Codex CLI)

Studio runs `codex exec` in its read-only sandbox, attaches the images of the likely package and
pin pages and reads the final answer. No window opens.

## Offline

Reads pin tables and dimension tables that exist as text in the PDF. It cannot read values
printed inside drawings, so it works best for tidy IC datasheets. Fill in the rest by hand.

## Long datasheets

Processors and SoCs can have hundreds of pages. Studio makes page images of up to 300 pages and
always includes the pages that matter: the ones it picked, every page that mentions a package,
pinout, ball map or land pattern, and the last pages (where package drawings often are). The AI
is told exactly which page images exist.

## Pad shapes

The AI gives the shape of every pad as drawn in the land pattern: rectangle, rounded rectangle,
round, oval, octagon, chamfered, trapezoid, ring (with spokes), ring segment or any outline, with
rotation where needed (see [footprints.md](footprints.md#pad-shapes)). LGA modules with A1/B2 pad names often have square
pads; BGA balls are always round. If a part comes out wrong, set **SMD pad shape** in the PACKAGE
panel to *All round* or *All rectangular*.

## Tips for good results

- Type the exact **Part** number and **Package** when the datasheet covers several variants.
- Datasheets of modules often give a separate "recommended footprint" page. If the result
  ignores it, say so in the Package field ("use the land pattern on page 32").
- Always compare the result with the datasheet. The Checks list tells you which pages were used.
