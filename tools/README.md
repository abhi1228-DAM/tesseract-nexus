# Reproduction and optional remote

## Desktop checks

Run from the repository root on macOS or Linux.

```sh
python3 nexus.py demo
python3 tests/check.py
```

The tests compile the controller and a desktop sketch with stubbed Arduino functions. The latter uses a pseudo-terminal for real serial framing. Other tests exercise release, malformed requests, a stalled command stream, timer rollover and failure to acknowledge. The replay UI test is a script-level test with a mock DOM. No physical GPIO or browser rendering is measured.

After an intentional simulation or template change, regenerate the checked-in assets before running the regression tests.

```sh
node bench/trajectory.js > bench/wave.json
python3 nexus.py demo
cp build/Bench.html Nexus-Bench.html
python3 tests/check.py
```

The USB wave reads the checked-in JSON. Review changes to the trajectory and test offline before any powered run.

## Target compilation

Use the [Arduino IDE guide](../docs/bench.md) or Arduino CLI. These optional commands download the Espressif toolchain if you don't already have the selected core. The install command changes your local core selection. The compile command does not upload.

```sh
INDEX=https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core update-index --additional-urls "$INDEX"
arduino-cli core install esp32:esp32@3.3.5 --additional-urls "$INDEX"
arduino-cli compile --fqbn esp32:esp32:esp32 firmware/nexus_cell
```

## Optional GitHub publication

The ZIP includes a local Git repository. If a private GitHub remote has **not** already been created, use an authenticated [GitHub CLI](https://cli.github.com/) on your Mac. Run `gh auth login` locally if necessary. Check the account and review the commit before invoking the helper. It creates a new private repository under abhi1228-DAM and pushes the checked-in history. It refuses to update an existing remote, force-push or publish uncommitted changes.

```sh
git status
git log --oneline
bash tools/create-private-repo.sh
```

If GitHub already has a repository with that name, inspect it before doing anything else. Never paste tokens into chat. See the [GitHub CLI command reference](https://cli.github.com/manual/gh_repo_create).
