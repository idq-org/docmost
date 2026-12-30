# Docmost — Informatici di Quartiere fork

Fork of [docmost/docmost](https://github.com/docmost/docmost) that IDQ uses for the association's knowledge base, which agents can also read over MCP (see [MCP.md](MCP.md)), with a task board for each space (see [TASKS.md](TASKS.md)) and a map of where the members live (see [MEMBER-MAP.md](MEMBER-MAP.md)). The project's original README is [`README.md`](../README.md).

## Branches

| Branch | Contents | Rules |
|---|---|---|
| `idq` (default) | Docmost plus our changes; deploys run from this branch | changes go in through PRs |
| `main` | exact copy of `docmost/docmost@main` | never commit to it by hand: the action updates it |

Neither branch can be deleted or force-pushed.

## Updates from Docmost

The [`Sync upstream`](workflows/sync-upstream.yml) action runs every night, or by hand from *Actions → Sync upstream → Run workflow*:

1. it brings `main` up to date with `docmost/docmost`;
2. if `main` has commits that `idq` doesn't, it opens a `main → idq` PR (one at a time).

Merge that PR with a **merge commit**: squash and rebase are disabled in the repo, so the history stays shared with upstream and later updates stay simple. Don't delete `main` after the merge.

If the PR has conflicts, resolve them locally:

```sh
git checkout idq && git pull
git fetch origin
git merge origin/main      # or a specific release, e.g. git merge v0.98.0
# resolve the conflicts, then:
git push
```

Conflicts can only happen in the Docmost files we modify, which are all listed in [`idq-upstream-files.txt`](idq-upstream-files.txt). When resolving them:

- with `git config rerere.enabled true` (see [Local development](#local-development)) Git remembers how you resolved a conflict and reapplies it when the same conflict comes back;
- `git grep -n "IDQ:"` lists our hook lines in Docmost files;
- don't merge `pnpm-lock.yaml` by hand: take Docmost's version and regenerate it with `git checkout --theirs pnpm-lock.yaml && pnpm install --lockfile-only && git add pnpm-lock.yaml`.

### The action's token

The action uses the default `GITHUB_TOKEN`, which needs no setup and never has to be renewed. It has two limits:

- GitHub never lets it update files in `.github/workflows`, so the sync fails when Docmost changes its own workflows, which is rare (the error mentions `workflows` permission);
- the PRs it opens don't trigger CI, so the action starts CI on the PR itself.

When the sync fails because of the first limit, update `main` with your own account (it needs the `workflow` scope in `gh`), then rerun the action so it opens the PR:

```sh
gh repo sync idq-org/docmost --branch main
```

The action also accepts a personal token without these limits, in the optional `SYNC_TOKEN` repository secret. We don't set it: personal tokens expire, and with an expired one the action fails on every run (`Bad credentials`) instead of falling back to `GITHUB_TOKEN`. If that happens, delete the secret:

```sh
gh secret delete SYNC_TOKEN -R idq-org/docmost
```

If we ever need it again, it's a [fine-grained token](https://github.com/settings/personal-access-tokens/new) with resource owner `idq-org`, access to `idq-org/docmost` only, and these repository permissions set to *Read and write*: **Contents**, **Pull requests**, **Workflows**.

## CI and deploy

Docmost runs at https://app.informaticidiquartiere.org, on the Hostinger VPS, in `/srv/docmost` (compose, `.env` with the secrets, nightly database backups in `backups/`).

- [`CI`](workflows/idq-ci.yml) runs on every PR to `idq`, on the PR merge result (`idq` with the PR merged in). The `idq` ruleset requires all three checks to merge:
  - `docker-build` builds the Docker image, which also type-checks the code;
  - `unit-tests` runs the IDQ unit tests of server and client (see [Tests](#tests)), with the Node version of the image;
  - `upstream-files` fails if the PR modifies a Docmost file that isn't listed in [`idq-upstream-files.txt`](idq-upstream-files.txt) (see [Keeping upstream merges easy](#keeping-upstream-merges-easy)).

  For the PRs it opens, Sync upstream starts CI itself (or by hand: *Actions → CI → Run workflow* with the PR number), and the results are written as statuses on the PR head. The actions CI uses are pinned to a commit SHA, with the version in a comment: to update one, use the SHA of the new release tag.
- [`Deploy`](workflows/idq-deploy.yml) runs on every push to `idq` (that is, on every merge), except when only files in `.github/` change, and runs `/srv/docmost/deploy.sh` on the VPS: it brings the code to `origin/idq` and rebuilds the containers. It can be rerun by hand from *Actions → Deploy → Run workflow*.

Never edit `/srv/docmost/src` by hand on the VPS: every deploy resets it to `origin/idq`.

## Local development

```sh
git clone https://github.com/idq-org/docmost.git && cd docmost
git remote add upstream https://github.com/docmost/docmost.git
git remote set-url --push upstream DISABLE   # no accidental pushes to upstream
gh repo set-default idq-org/docmost          # gh PRs go here, not to docmost/docmost
git config rerere.enabled true               # reuse conflict resolutions across upstream merges
```

The `apps/server/src/ee` submodule points to Docmost's Enterprise edition, which is private: it isn't needed and must not be initialized.

### Tests

The unit tests run in CI as well. The end-to-end tests run only by hand: run them before opening a PR that changes server code, and after merging an update from Docmost.

Unit tests (the client's need Node 25 or later, like the Docker image's Node 26: Node 24 rejects an option vitest passes):

```sh
pnpm install
pnpm --filter server exec jest src/idq
pnpm --filter client exec vitest run src/idq
```

End-to-end tests run against a real instance, and each suite needs an empty database (it creates the workspace):

```sh
docker run -d --name idq-test-db -e POSTGRES_USER=docmost -e POSTGRES_PASSWORD=docmost -e POSTGRES_DB=docmost -p 55432:5432 postgres:18
docker run -d --name idq-test-redis -p 56379:6379 redis:7
pnpm build

# in another terminal: the server (it applies Docmost's and our migrations at startup)
cd apps/server && NODE_ENV=production PORT=3300 APP_URL=http://localhost:3300 \
  APP_SECRET=a-long-local-secret-of-at-least-32-chars \
  DATABASE_URL=postgresql://docmost:docmost@localhost:55432/docmost \
  REDIS_URL=redis://127.0.0.1:56379 MAIL_DRIVER=smtp SMTP_HOST=127.0.0.1 \
  node dist/main

# one suite: idq-tasks, idq-mcp or idq-member-map
cd apps/server && IDQ_E2E_URL=http://localhost:3300 \
  IDQ_E2E_DATABASE_URL=postgresql://docmost:docmost@localhost:55432/docmost \
  npx jest --config test/jest-e2e.json --runInBand idq-tasks
```

Before the next suite, give it an empty database and restart the server:

```sh
docker exec idq-test-db psql -U docmost -d postgres -c 'drop database docmost with (force)' -c 'create database docmost'
docker exec idq-test-redis redis-cli flushall
```

Without `IDQ_E2E_URL` the end-to-end suites are skipped.

## Rules for changes

- Everything in the repo is in English: code, comments, Markdown files, commit messages and PRs. UI text is written in English in the code, as in Docmost, and its Italian translation lives in our own translation files.
- Follow [Keeping upstream merges easy](#keeping-upstream-merges-easy).
- No credentials or association data in the repo: the fork is public (AGPL-3.0 license).
- PRs go to `idq` in this repo, never to `docmost/docmost`.
- Everything respects Docmost's space permissions: every feature has a test with a user who can't see a restricted space.
- Before starting a feature, comment on its issue, so that two people don't work on the same thing.

## Keeping upstream merges easy

Git only reports a conflict when Docmost and we change the same lines. New files never conflict, so the goal is to touch as few Docmost files as possible, with as few lines as possible.

- **Our code lives in our own folders.** Server: `apps/server/src/idq/`, one subfolder per feature, all registered in `IdqModule`. Client: `apps/client/src/idq/`, one subfolder per feature. Tests: `apps/server/test/idq-*`. Fork docs and workflows: `.github/`.
- **We reach Docmost through `idq/core`.** Features don't depend on Docmost's internals directly, so an upstream change is fixed in one place:
  - server: `apps/server/src/idq/core/` resolves the Docmost controllers and services that Docmost's modules don't export (`IdqDocmost`) and holds the shared page permission checks (`IdqPageAccess`). Framework pieces (guards, decorators, entity types, exported repositories) are imported directly;
  - client: `apps/client/src/idq/core/docmost.ts` is the only file that imports from Docmost's client; features import from it, and from the helpers next to it (space sidebar entry, sidebar tree, page labels, box under the page title, translations).
- **One hook line per extension point.** When a Docmost file has to know about our code, it gets one import and one line, marked with an `IDQ:` comment, and the actual list of modules, routes or menu items lives in our files. For example `app.module.ts` imports only `IdqModule`, and each server feature registers inside it. Likewise the client router and the settings menu each get a single line that spreads our own list of routes or items, so a new feature only adds to our files.
- **Leave the code around a hook as it is.** No reformatting, reordering or drive-by fixes in Docmost files: every changed line is a possible conflict.
- **Database: only our own tables.** Tables are prefixed `idq_`. Migrations live in `apps/server/src/idq/database/migrations` with their own tracking table, so they never interleave with Docmost's. Ours can run out of name order (features are developed on parallel branches, so one merged later may be named earlier): a migration must not depend on another IDQ migration that isn't in `idq` yet. Never add columns to Docmost tables: extra data goes in an `idq_` table that references the Docmost row (for example by `user_id` or `page_id`).
- **Translations in our own files**, not in `apps/client/public/locales`, which Docmost updates often.
- **Dependencies**: use what Docmost already depends on when you can. A new dependency changes `package.json` and `pnpm-lock.yaml`. Resolve lockfile conflicts by regenerating the file, as described in [Updates from Docmost](#updates-from-docmost).
- **Every Docmost file we modify is listed** in [`idq-upstream-files.txt`](idq-upstream-files.txt), with the reason. The `upstream-files` CI check fails when a PR modifies a Docmost file that isn't listed, so each new one is a deliberate choice that shows up in review. When we stop modifying a file, remove it from the list.

## Licenses

Two licenses coexist in the repo, and both must be respected.

### Enterprise code: not used

These folders are under the *Docmost Enterprise License*:
- `apps/server/src/ee` (private submodule, not initialized);
- `apps/client/src/ee`;
- `packages/ee`;
- `packages/base-formula`.

That code can be used in production only with a subscription, and modifications to it also belong to Docmost. Therefore:

- don't open, copy, adapt or import anything from those folders. Whoever builds a feature similar to one of the paid editions (kanban, API keys, OAuth, MCP) writes it from scratch, without looking at that code;
- don't create files under `ee/` paths and don't replace Enterprise modules;
- don't touch license checks (`LicenseCheckService`, `hasFeature`, feature flags) or settings tied to the paid editions (for example `mcpEnabled`), and don't unlock any paid feature;
- our image is built from the same code as the official Community images: the client's Enterprise code is there, but it stays off without a license, as in those images, and must never be enabled or modified.

### AGPL-3.0 core: used and modified, with its obligations

- Our code is under AGPL-3.0, like the repo.
- Keep the license files and copyright notices of Docmost and of the libraries.
- Since the app running on the VPS is modified, its interface must offer users a link to the source code (AGPL section 13). It links the source of the running commit at the bottom of the app's sidebar, on the login pages and on public pages (`apps/client/src/idq/source-link/`): every new layout must keep it.

### Trademark and sources

- "Docmost" is a trademark of Docmost, Inc. Our additions are named as IDQ features (for example "IDQ MCP") and are not presented as official Docmost features. Don't use their logo for our features, and use the name only descriptively (for example "compatible with…").
- For compatibility, use only Docmost's public documentation.
- Third-party libraries and services must have compatible licenses (MIT, Apache-2.0…), and their notices are kept.

Every PR that adds features states in its description that it complies with this section. Review checks that it doesn't touch `ee/` paths or license checks.

## Planned features

Open issues labelled [`idq`](https://github.com/idq-org/docmost/issues?q=is%3Aopen+label%3Aidq):

- [#12](https://github.com/idq-org/docmost/issues/12): deadlines and reminders on tasks and pages;
- [#32](https://github.com/idq-org/docmost/issues/32): page history in the MCP. The read tools are done; whether to add a restore tool is still open.

Already done: the source code link (#8), the MCP (#5, #27: [MCP.md](MCP.md)), the task board (#3: [TASKS.md](TASKS.md)) and the members map (#4: [MEMBER-MAP.md](MEMBER-MAP.md)).
