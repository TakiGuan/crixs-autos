---
title: Developer Toolchains Under Corporate SASE TLS Inspection
summary: While migrating old Logseq notes, I found that corporate certificate issues from the legacy proxy era are still very much alive under SASE gateways like Cato. Here is why they feel more random now, and a clean setup that avoids disabling TLS verification.
lang: en
draft: false
---

I recently went through my old Logseq vault to see what was still worth migrating here. Most project trackers, meeting notes, and one-off commands from 2021 to 2024 are long obsolete. One cluster of notes stood out, though: Rust `cargo` failing with `SSL Connect Error`, Python and Yarn hitting certificate failures behind the corporate firewall, and an MCP server failing to fetch over HTTPS.

At first, I assumed those headaches were behind us once the network moved from a legacy explicit HTTP proxy to a SASE gateway like Cato. A quick check on my current machine proved the opposite. The problem did not disappear. It just became more selective and harder to spot. This note is a cleaned-up version of those Logseq findings that still matter today.

## Why SASE Makes TLS Errors Feel Random

With a legacy explicit proxy, the setup was tedious but predictable. Without `HTTP_PROXY` and `HTTPS_PROXY`, almost nothing connected. Once configured, everything went through the same path and failed in the same way.

Under a SASE gateway with **Selective TLS Inspection**, the behavior splits:

- Major developer registries such as `github.com`, `registry.npmjs.org`, and `pypi.org` are often bypassed and keep their original public certificates.
- Less common registries, newer tools, or third-party APIs such as `crates.io`, `context7.com`, and various SaaS or MCP endpoints are intercepted and re-signed with the corporate SASE Root CA.

As a result, 90% of your daily commands work fine. Then one day you install a new CLI, call a new API, or run a Python script, and it suddenly throws `CERTIFICATE_VERIFY_FAILED`, `UNABLE_TO_VERIFY_LEAF_SIGNATURE`, or a socket disconnect. Because `git pull` and `npm install` worked five minutes earlier, it is easy to assume the remote service is down.

## The Real Root Cause: Fragmented Trust Stores

Once IT pushes the SASE Root CA into the Windows Root Certificate Store, browsers and native apps trust it automatically. Developer runtimes, however, do not share a single trust store:

| Tool / Runtime | Default Trust Store | Behavior Under TLS Inspection |
| :--- | :--- | :--- |
| Browsers, `curl.exe`, Python `urllib` | Windows Root Store | Works out of the box |
| Python `requests` / `httpx` / `pip` | Bundled `certifi` (Mozilla CA bundle) | Ignores the OS store and fails on inspected hosts |
| Node.js (older or bundled runtimes) | Built-in CA bundle | Fails unless configured, though newer Node releases are adding system CA support |
| Deno | Built-in Mozilla CA bundle | Ignores the OS store by default |
| Git for Windows | Bundled OpenSSL CA file | Fails on inspected hosts unless switched to `schannel` |
| Rust `cargo` (Windows) | `schannel` (OS store plus revocation checks) | Trusts the CA, yet blocked CRL/OCSP checks often trigger `SSL Connect Error` |
| WSL2 | Linux `/etc/ssl/certs` | Isolated from the Windows store and requires a separate import |

When debugging a sudden TLS failure, check two things first: who actually signed the certificate for that host, and whether the failing runtime reads the OS store or its own bundled CA list.

## Dropping the Old Shortcuts

Looking back at the quick fixes I had saved in Logseq, nearly all of them just turned verification off:

- Setting `NODE_TLS_REJECT_UNAUTHORIZED=0` in an MCP launcher script
- Leaving `http.sslverify false` in global Git config
- Patching a third-party Python package to downgrade an HTTPS endpoint to HTTP

They unblock you in ten seconds, but they quietly disable TLS validation across the whole process or tool. Worse, the moment you switch machines or reinstall a runtime, the same failure comes right back.

## A Clean Setup Without Disabling Verification

A better approach is to export the SASE Root CA once (or keep a combined public-plus-SASE bundle, for example `~/.certs/ca-bundle-cato.pem`) and point each runtime to either the OS trust store or that file.

**Python (`requests` / `pip` / `uv`)**

```powershell
# Point to a combined bundle containing public CAs plus the SASE Root CA
[Environment]::SetEnvironmentVariable("REQUESTS_CA_BUNDLE", "$HOME\.certs\ca-bundle-cato.pem", "User")
[Environment]::SetEnvironmentVariable("SSL_CERT_FILE", "$HOME\.certs\ca-bundle-cato.pem", "User")
```

If you use `uv`, you can also enable native TLS directly with `--native-tls` or `UV_NATIVE_TLS=true`. For standard `pip` environments, `pip-system-certs` lets Python delegate to the OS store.

**Node.js and MCP Tools**

Prefer `--use-system-ca` on newer Node versions, or append the SASE Root CA via `NODE_EXTRA_CA_CERTS` instead of disabling verification:

```powershell
[Environment]::SetEnvironmentVariable("NODE_EXTRA_CA_CERTS", "$HOME\.certs\cato-root.pem", "User")
```

**Deno**

```powershell
[Environment]::SetEnvironmentVariable("DENO_TLS_CA_STORE", "mozilla,system", "User")
```

**Git for Windows**

Remove `http.sslverify false` and switch to Windows native `schannel` so Git reads the Windows Root Store directly:

```powershell
git config --global --unset http.sslverify
git config --global http.sslBackend schannel
```

**Rust / Cargo (Windows)**

Keep certificate verification enabled, and only disable CRL revocation checks in `~/.cargo/config.toml` when the corporate firewall blocks revocation endpoints:

```toml
[http]
check-revoke = false
```

**WSL2**

Copy the exported `.crt` root certificate into the Linux trust store and refresh it:

```bash
sudo cp cato-root.crt /usr/local/share/ca-certificates/
sudo update-ca-certificates
```

## Closing Thought

Moving from an explicit proxy to SASE makes day-to-day networking much smoother, and runtimes are slowly getting better at reading OS trust stores. Still, as long as corporate TLS inspection exists alongside ecosystems that ship their own CA bundles, the "GitHub works, random API fails" bug will keep coming back.

Turning those scattered Logseq snippets into one proper configuration note beats rediscovering the same insecure workarounds two years from now.
