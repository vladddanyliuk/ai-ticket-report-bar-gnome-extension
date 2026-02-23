# AI Ticket Report Bar (GNOME Shell Extension)

Top-bar helper for GNOME Shell that uses the OpenAI Responses API to:

- correct text
- create/correct a short ticket report

The extension returns only the final text (no explanations) and copies results to the clipboard.

## Tested / Written For

This extension was written and tested on:

```text
PRETTY_NAME="Ubuntu 24.04.4 LTS"
NAME="Ubuntu"
VERSION_ID="24.04"
VERSION="24.04.4 LTS (Noble Numbat)"
VERSION_CODENAME=noble
ID=ubuntu
ID_LIKE=debian
HOME_URL="https://www.ubuntu.com/"
SUPPORT_URL="https://help.ubuntu.com/"
BUG_REPORT_URL="https://bugs.launchpad.net/ubuntu/"
PRIVACY_POLICY_URL="https://www.ubuntu.com/legal/terms-and-policies/privacy-policy"
UBUNTU_CODENAME=noble
LOGO=ubuntu-logo
```

GNOME Shell target: `46` (Ubuntu 24.04 default).

## Features

- Panel button (`AI`) with text input
- `Correct Text` and `Create/Correct Ticket Report`
- Clipboard copy of result
- Recent results history (3 items)
- Preferences for API key + model
- No bundled GIF assets (uses a symbolic busy indicator instead)

## Local Install / Update

```bash
chmod +x ./install-update.sh
./install-update.sh
```

Then:

```bash
gnome-extensions enable ai-ticket-report@vladddanyliuk.github.io
gnome-extensions prefs ai-ticket-report@vladddanyliuk.github.io
```

On Wayland, log out and back in if GNOME Shell does not detect the extension immediately.

## Upload / Release (GNOME Extensions)

Create a clean zip package from the project root:

```bash
gnome-extensions pack --force .
```

Notes:

- `metadata.json` now targets GNOME Shell `46`
- `schemas/gschemas.compiled` is intentionally not committed (generated during local install by `install-update.sh`)
- `metadata.json` includes a GitHub project URL for the Extensions app / listing

## License

MIT License (`LICENSE`) - free to use, modify, and distribute.
