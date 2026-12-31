# brain-map preview

Welcome to the private preview of **brain-map**, an AI-assisted atlas of brain circuits and the evidence behind them. This is a frozen copy of edition `d00ab30`. Five minutes and a sentence or two are enough to help.

**Assigned an independent source reading?** Check with the person who invited you before opening the preview. The atlas contains earlier interpretations.

**Using an agent?** Give it a local clone with [AGENTS.md](AGENTS.md). Ask for its own first impressions before sharing your interpretation. The [data file](site/data/atlas.json) is available for a deeper look afterwards.

## Open the atlas locally

After accepting your invitation, open a terminal with Git, GitHub access and Python 3. Run these commands in a folder that has no previous copy of the preview.

```sh
git clone https://github.com/PhantasticU/brain-map-preview.git
cd brain-map-preview
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

Leave that terminal open and visit [the welcome page](http://127.0.0.1:8000/welcome/). Check that **Atlas revision** in the footer matches the invited edition (`d00ab30`) before exploring.

**Returning with a local copy?** Run just the last line from its root and check the same footer against your invitation. If it differs, press **Ctrl+C** and clone into a fresh folder using the steps above. Keep earlier notes with their original edition.

Use a trusted computer. Keep the preview within the invited group. Don’t publish it, forward the port or share the clone. If an agent’s GitHub integration cannot see the repository, point it at your local clone. Keep your sign-in details private. When finished, close the tabs and press **Ctrl+C** in the terminal.

## Start on your own

Choose **Open the atlas** and explore whatever catches your eye. What would you show a colleague? Write down what you think it says and where you first hesitated. Reply privately to the person who invited you before opening the guided example, reading issues or comparing notes. If you’re helping someone else explore, let them answer in their own words.

## After everyone has replied

The [team guide](http://127.0.0.1:8000/team/) and the optional example on the welcome page are good next stops. Agents can now use the [worked example](EXPLORING.md) to inspect the data. Keep the study’s findings separate from what they tell us about humans. Preview feedback and AI readings carry no formal human review credit.

If you’d like to contribute, pick **one** thing to change or keep and explain why. See [CONTRIBUTING.md](CONTRIBUTING.md) for the team workflow. You can reply privately or use this repository’s Issues for a shared proposal. Everyone with repository access can see the issue and the account that posts it. Use only non-sensitive search terms. Keep sensitive concerns and credit preferences in private replies. **Suggest a change** prepares a draft on your device and sends nothing.

Please retain the [source credits and licences](http://127.0.0.1:8000/credits/). Ask before sharing, quoting or naming anyone who gave feedback.

## About this snapshot

The edition ID on the welcome page identifies the upstream atlas build. This preview has separate Git history. It includes the interactive site and its structured data, including source identifiers, AI reader names and analysis provenance. Some published case descriptions include age and sex. Respect participant privacy and avoid attempts to identify individuals. Some analyses have limited detail in this edition. Missing results do not establish an absence of evidence.

The atlas code, preview guides, templates and repository documentation use [Apache 2.0](LICENSE). The [atlas data](site/data/atlas.json) and [study credits](site/credits/bundle/README.md) use [CC BY 4.0](site/credits/LICENSES/CC-BY-4.0.txt). Retain the [third-party notices](NOTICE). Original sources keep their own terms. The metadata under `site/credits/` describes the upstream release and includes paths for files outside this preview.
