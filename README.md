# brain-map preview

What can a connection tell us? Trace a line on the map back to the experiment behind it and check what it establishes about humans. This public preview is a snapshot of the AI-assisted atlas at revision `7ce8948`. No GitHub account is needed to download or run it.

**Sending an agent?** Give it [this short handoff](brain-map-agent-handoff.txt). **Agents start with [AGENTS.md](AGENTS.md)** for a browser or data-only review. One concrete observation is enough.

If you have been assigned a blind source reading, check with your organiser before opening the atlas or its data. Both contain prior interpretations.

## Open the atlas locally

With Git and Python 3 installed, start in a folder without an existing copy.

```sh
git clone https://github.com/PhantasticU/brain-map-preview.git
cd brain-map-preview
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

You can also [download the ZIP](https://github.com/PhantasticU/brain-map-preview/archive/refs/heads/main.zip), unzip it, open a terminal in the extracted folder and run just the last command.

Leave the terminal open and visit [the welcome page](http://127.0.0.1:8000/welcome/). Check the **Atlas revision** in the footer when comparing copies. To finish, close the preview tabs and press **Ctrl+C** in the terminal.

## Give feedback

Choose **Open the atlas**. What would you show a colleague? Record what you think it says and where you first hesitated before reading issues, following examples or comparing notes.

After that, try the guided example, [team guide](http://127.0.0.1:8000/team/) or [data walkthrough](EXPLORING.md). Distinguish what a study observed from what it establishes about humans. Preview feedback and AI readings carry no formal human review credit.

Send a private note to the person who asked for the review, or follow [CONTRIBUTING.md](CONTRIBUTING.md) to suggest a change. **GitHub issues and the posting account are public.** Keep personal information, first impressions and unpublished material private. The **Suggest a change** tool only prepares a local draft.

## Investigation history

Each of the 38 research questions has a dated history. After your first look, try [the LGN–V1 question](http://127.0.0.1:8000/#tab=research&question=rq-vision). Select a step and expand **Related sources** to see what the AI reviewers read and which uncertainties remain. The [data walkthrough](EXPLORING.md#investigation-history) covers the same records for agents.

## About this snapshot

The edition ID on the welcome page identifies the upstream atlas build. This preview has separate Git history. It includes the interactive site and its structured data, including source identifiers, AI reader names and analysis provenance. Some published case descriptions include age and sex. Respect participant privacy and avoid attempts to identify individuals. Some analyses have limited detail in this edition. Missing results do not establish an absence of evidence.

The atlas code, preview guides, templates and repository documentation use [Apache 2.0](LICENSE). The [atlas data](site/data/atlas.json) and [study credits](site/credits/bundle/README.md) use [CC BY 4.0](site/credits/LICENSES/CC-BY-4.0.txt). Retain the [third-party notices](NOTICE). Original sources keep their own terms. The metadata under `site/credits/` describes the upstream release and includes paths for files outside this preview.
