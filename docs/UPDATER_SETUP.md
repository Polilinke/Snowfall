# Winterfall signed updater setup

Winterfall's in-app updater uses the official Tauri v2 updater plugin. Updates are accepted only when the downloaded installer has a valid signature.

## One-time key setup

1. On the Windows development machine, generate a Tauri updater key pair with the Tauri CLI:
   `npm run tauri signer generate -- -w "$HOME/.tauri/winterfall.key"`
2. Keep `winterfall.key` private and backed up. Never commit it, upload it to an issue, or send it in chat.
3. Copy the contents of `winterfall.key.pub` into `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.
4. Add the private key file contents as a GitHub Actions repository secret named `TAURI_SIGNING_PRIVATE_KEY`. If the key has a password, add `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` too.
5. Enable updater artifact generation in the Tauri bundle config (`bundle.createUpdaterArtifacts: true`) and pass those secrets to the release build job.
6. Publish the signed NSIS/MSI updater bundles and the matching `latest.json` manifest to each GitHub Release.

The public key is safe to publish. The private key is not. Losing the private key means existing installations can no longer verify future updates signed with a replacement key.

## Current state

The app-side updater plugin, update check/install UI, GitHub Releases endpoint, and restart permission are wired in. Automatic installation remains gated until the public key and GitHub Actions private-key secret are configured and signed release artifacts plus `latest.json` are published. Until then, the Update Centre falls back to the normal GitHub release page for manual installer downloads.
