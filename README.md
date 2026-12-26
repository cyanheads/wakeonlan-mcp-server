<div align="center">
  <h1>@cyanheads/wakeonlan-mcp-server</h1>
  <p><b>Wake LAN machines with Wake-on-LAN magic packets from host profiles, then confirm they came up via MCP. STDIO or Streamable HTTP.</b>
  <div>4 Tools</div>
  </p>
</div>

<div align="center">

[![Version](https://img.shields.io/badge/Version-0.3.0-blue.svg?style=flat-square)](./CHANGELOG.md) [![License](https://img.shields.io/badge/License-Apache%202.0-orange.svg?style=flat-square)](./LICENSE) [![MCP SDK](https://img.shields.io/badge/MCP%20SDK-^2.5.0-green.svg?style=flat-square)](https://modelcontextprotocol.io/) [![npm](https://img.shields.io/npm/v/@cyanheads/wakeonlan-mcp-server?style=flat-square&logo=npm&logoColor=white)](https://www.npmjs.com/package/@cyanheads/wakeonlan-mcp-server) [![TypeScript](https://img.shields.io/badge/TypeScript-^7.1.2-3178C6.svg?style=flat-square)](https://www.typescriptlang.org/) [![Bun](https://img.shields.io/badge/Bun-v1.4.4-blueviolet.svg?style=flat-square)](https://bun.sh/)

</div>

<div align="center">

[![Install in Claude Desktop](https://img.shields.io/badge/Install_in-Claude_Desktop-D97757?style=for-the-badge&logo=anthropic&logoColor=white)](https://github.com/cyanheads/wakeonlan-mcp-server/releases/latest/download/wakeonlan-mcp-server.mcpb) [![Install in Codex](https://img.shields.io/badge/Install_in-Codex-000000?style=for-the-badge&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyByb2xlPSJpbWciIHZpZXdCb3g9IjAgMCAyNCAyNCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48dGl0bGU%2BT3BlbkFJPC90aXRsZT48cGF0aCBmaWxsPSJ3aGl0ZSIgZD0iTTIyLjI4MTkgOS44MjExYTUuOTg0NyA1Ljk4NDcgMCAwIDAtLjUxNTctNC45MTA4IDYuMDQ2MiA2LjA0NjIgMCAwIDAtNi41MDk4LTIuOUE2LjA2NTEgNi4wNjUxIDAgMCAwIDQuOTgwNyA0LjE4MThhNS45ODQ3IDUuOTg0NyAwIDAgMC0zLjk5NzcgMi45IDYuMDQ2MiA2LjA0NjIgMCAwIDAgLjc0MjcgNy4wOTY2IDUuOTggNS45OCAwIDAgMCAuNTExIDQuOTEwNyA2LjA1MSA2LjA1MSAwIDAgMCA2LjUxNDYgMi45MDAxQTUuOTg0NyA1Ljk4NDcgMCAwIDAgMTMuMjU5OSAyNGE2LjA1NTcgNi4wNTU3IDAgMCAwIDUuNzcxOC00LjIwNTggNS45ODk0IDUuOTg5NCAwIDAgMCAzLjk5NzctMi45MDAxIDYuMDU1NyA2LjA1NTcgMCAwIDAtLjc0NzUtNy4wNzI5em0tOS4wMjIgMTIuNjA4MWE0LjQ3NTUgNC40NzU1IDAgMCAxLTIuODc2NC0xLjA0MDhsLjE0MTktLjA4MDQgNC43NzgzLTIuNzU4MmEuNzk0OC43OTQ4IDAgMCAwIC4zOTI3LS42ODEzdi02LjczNjlsMi4wMiAxLjE2ODZhLjA3MS4wNzEgMCAwIDEgLjAzOC4wNTJ2NS41ODI2YTQuNTA0IDQuNTA0IDAgMCAxLTQuNDk0NSA0LjQ5NDR6bS05LjY2MDctNC4xMjU0YTQuNDcwOCA0LjQ3MDggMCAwIDEtLjUzNDYtMy4wMTM3bC4xNDIuMDg1MiA0Ljc4MyAyLjc1ODJhLjc3MTIuNzcxMiAwIDAgMCAuNzgwNiAwbDUuODQyOC0zLjM2ODV2Mi4zMzI0YS4wODA0LjA4MDQgMCAwIDEtLjAzMzIuMDYxNUw5Ljc0IDE5Ljk1MDJhNC40OTkyIDQuNDk5MiAwIDAgMS02LjE0MDgtMS42NDY0ek0yLjM0MDggNy44OTU2YTQuNDg1IDQuNDg1IDAgMCAxIDIuMzY1NS0xLjk3MjhWMTEuNmEuNzY2NC43NjY0IDAgMCAwIC4zODc5LjY3NjVsNS44MTQ0IDMuMzU0My0yLjAyMDEgMS4xNjg1YS4wNzU3LjA3NTcgMCAwIDEtLjA3MSAwbC00LjgzMDMtMi43ODY1QTQuNTA0IDQuNTA0IDAgMCAxIDIuMzQwOCA3Ljg3MnptMTYuNTk2MyAzLjg1NThMMTMuMTAzOCA4LjM2NCAxNS4xMTkyIDcuMmEuMDc1Ny4wNzU3IDAgMCAxIC4wNzEgMGw0LjgzMDMgMi43OTEzYTQuNDk0NCA0LjQ5NDQgMCAwIDEtLjY3NjUgOC4xMDQydi01LjY3NzJhLjc5Ljc5IDAgMCAwLS40MDctLjY2N3ptMi4wMTA3LTMuMDIzMWwtLjE0Mi0uMDg1Mi00Ljc3MzUtMi43ODE4YS43NzU5Ljc3NTkgMCAwIDAtLjc4NTQgMEw5LjQwOSA5LjIyOTdWNi44OTc0YS4wNjYyLjA2NjIgMCAwIDEgLjAyODQtLjA2MTVsNC44MzAzLTIuNzg2NmE0LjQ5OTIgNC40OTkyIDAgMCAxIDYuNjgwMiA0LjY2ek04LjMwNjUgMTIuODYzbC0yLjAyLTEuMTYzOGEuMDgwNC4wODA0IDAgMCAxLS4wMzgtLjA1NjdWNi4wNzQyYTQuNDk5MiA0LjQ5OTIgMCAwIDEgNy4zNzU3LTMuNDUzN2wtLjE0Mi4wODA1TDguNzA0IDUuNDU5YS43OTQ4Ljc5NDggMCAwIDAtLjM5MjcuNjgxM3ptMS4wOTc2LTIuMzY1NGwyLjYwMi0xLjQ5OTggMi42MDY5IDEuNDk5OHYyLjk5OTRsLTIuNTk3NCAxLjQ5OTctMi42MDY3LTEuNDk5N1oiLz48L3N2Zz4%3D)](https://developers.openai.com/codex/mcp) [![Install in GitHub Copilot](https://img.shields.io/badge/Install_in-GitHub_Copilot-000000?style=for-the-badge&logo=githubcopilot&logoColor=white)](https://vscode.dev/redirect?url=vscode:mcp/install?%7B%22name%22%3A%22wakeonlan-mcp-server%22%2C%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22%40cyanheads%2Fwakeonlan-mcp-server%22%5D%7D)

[![Framework](https://img.shields.io/badge/Built%20on-@cyanheads/mcp--ts--core-67E8F9?style=flat-square)](https://www.npmjs.com/package/@cyanheads/mcp-ts-core)

</div>

---

## Overview

Wake a sleeping desktop, GPU box, NAS, or lab machine by name and wait for a service such as SSH to accept a connection. Run the server on the same LAN as the target. Even a status check opens a TCP connection, which can wake a machine configured for network activity.

### Tools

| Tool | Description |
|:---|:---|
| `wol_wake_host` | Send magic packets to a configured host, then wait for its TCP check port to answer |
| `wol_check_host` | Check a TCP port once or wait for it to open. Sends no magic packet, though TCP traffic can wake the host |
| `wol_list_hosts` | List host profiles and whether a local interface matches each broadcast |
| `wol_list_reference` | Wake-on-LAN reference by topic: packet format, target setup, power states, troubleshooting, profile format, sender traps |

### Skills

| Skill | Description |
|:---|:---|
| `wakeonlan-guide` | When a wake is warranted versus a status check, how to read `refused`, `no_answer`, and `not_reachable` before calling a machine off or a wake failed, which wake-failure checks need a person at the target, and how to add a host |

Served over MCP as `skill://wakeonlan-guide/SKILL.md` and shipped in the npm package under `skills/`.

## Capability reference

Both host actions take an `alias` from `wol_list_hosts` (case-insensitive). The optional `wait_for_s` is an integer from 0 to 55 seconds. Both tools trim strings, treat blanks as omitted and accept ASCII digits such as `" 002 "`. Signs, fractions and exponents in strings are invalid.

During a wait, probes run every 2 s until one connects. Each in-window probe gets up to 1.5 s or the remaining time, whichever is shorter. A final probe at the deadline gets 2.5 s. The budgets below exclude UDP and scheduling overhead.

### `wol_wake_host` <sub>tool</sub>

- Sends 3 magic packets 500 ms apart, even if the initial probe connects. The default wait is 30 s from the first send. Set `wait_for_s: 0` to skip all probes
- With an address and a positive wait, the initial probe gets 1.5 s before sending. The wait and probe budget is `wait_for_s + 4` seconds (59 s at the cap)
- `state` is `already_awake` (initial connection), `awake` (`time_to_answer_ms` gives an upper bound from the first send), `not_reachable` (no connection), or `unverified` (`unverified_reason` is `wait_disabled` or `no_address`). The last two include `guidance`. See `probe.last_outcome` and optional `probe.last_error_code` for the final attempt
- `unknown_host`, `off_segment` (no matching broadcast), and retryable `wake_in_progress` (another wake for this host) send nothing. A retryable `socket_error` reports the failed `stage` and `packets_sent`

---

### `wol_check_host` <sub>tool</sub>

- Opens TCP connections only to the profile’s `address` and `check_port`. Omit `wait_for_s` or pass 0 for one 2.5 s probe. A positive wait starts with an immediate probe and budgets `wait_for_s + 2.5` seconds
- Use `{"alias":"gpu-box","wait_for_s":55}` to follow a slow boot without sending more magic packets. TCP can trigger wake on a Windows adapter with pattern wake enabled or via a Mac’s Sleep Proxy for an advertised service
- `attempts` and `elapsed_ms` cover the whole check. The last probe determines `outcome` (`open`, `refused`, `no_answer`), `reachable` (true only for `open`), `latency_ms` (open or refused) and optional `error_code` (coded `no_answer` only)
- Fails as `unknown_host`, or `no_address` when the profile has no address to probe

---

### `wol_list_hosts` <sub>tool</sub>

- No input. Returns every profile in config order: `alias`, `description`, `mac`, `address`, `check_port`, `wol_port`, `broadcast` with `broadcast_source` (`configured`, `derived`, or `unresolved`), and `secureon_set` (never the password)
- `on_segment` reports whether the server can select a broadcast, with `interface` and `local_address` when true. Listing sends no traffic and cannot confirm delivery
- `config_source` (`file`, `inline`, or `none`) and `config_path` name where the profiles came from

---

### `wol_list_reference` <sub>tool</sub>

- `topic`: `packet-format`, `prerequisites`, `sleep-states`, `troubleshooting`, `host-profiles`, or `sender-environment`
- Static markdown with no network access; every response lists all `topics` for navigation

## Features

Built on [`@cyanheads/mcp-ts-core`](https://github.com/cyanheads/mcp-ts-core): stdio and Streamable HTTP transports, pluggable auth (`none` / `jwt` / `oauth`), swappable storage (`in-memory`, `filesystem`, `Supabase`, `Cloudflare KV/R2/D1`), structured logging with optional OpenTelemetry tracing.

Wake-on-LAN-specific:

- Callers pass an alias. Only the operator sets the MAC, address, broadcast and ports. The server never returns or logs the configured SecureOn password, but the packet contains it in cleartext
- With an IPv4 address and no explicit broadcast the longest matching local prefix wins. For a shared configured broadcast, the server prefers a subnet containing the IPv4 target, then the longest prefix. Ties follow interface order
- A TCP connection confirms that a service accepted the connection. It cannot identify the machine or establish what woke it
- The LAN layer is Node's own `node:dgram`, `node:net`, and `node:os`, with no third-party networking dependency

Agent-friendly output:

- Results, not errors, for every wait outcome: `state` plus a `guidance` next step naming the tool or reference topic to call
- Typed failures with recovery hints: `unknown_host` lists up to 20 configured aliases, `off_segment` names the local subnets it compared, and on macOS `socket_error` points at the Local Network permission
- A `refused` connection suggests checking the service and port. A timeout (`no_answer`) can mean sleep, a late refusal, or filtering on an awake host. A lookup error means the name failed to resolve before connecting. Check spelling or use a DHCP-reserved IPv4 address, since a sleeping host may stop answering for its `.local` name

## Getting started

Add the following to your MCP client configuration file, pointing `WOL_HOSTS_FILE` at your [hosts file](#host-profiles).

```json
{
  "mcpServers": {
    "wakeonlan-mcp-server": {
      "type": "stdio",
      "command": "bunx",
      "args": ["@cyanheads/wakeonlan-mcp-server@latest"],
      "env": {
        "MCP_TRANSPORT_TYPE": "stdio",
        "MCP_LOG_LEVEL": "info",
        "WOL_HOSTS_FILE": "~/.config/wakeonlan/hosts.json"
      }
    }
  }
}
```

Or with npx (no Bun required):

```json
{
  "mcpServers": {
    "wakeonlan-mcp-server": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@cyanheads/wakeonlan-mcp-server@latest"],
      "env": {
        "MCP_TRANSPORT_TYPE": "stdio",
        "MCP_LOG_LEVEL": "info",
        "WOL_HOSTS_FILE": "~/.config/wakeonlan/hosts.json"
      }
    }
  }
}
```

The Claude Desktop `.mcpb` bundle (the install badge above) asks for a hosts file or inline hosts JSON when you install it.

For Streamable HTTP, set the transport and start the server:

```sh
MCP_TRANSPORT_TYPE=http MCP_HTTP_PORT=3010 WOL_HOSTS_FILE=~/.config/wakeonlan/hosts.json bun run start:http
# Server listens at http://localhost:3010/mcp
```

### Prerequisites

- [Bun v1.4.4](https://bun.sh/) or higher (or Node.js v24+).
- A machine attached to the same LAN segment as the hosts it wakes. Run the server on that machine's OS, or in [Docker](#docker) with host networking on Linux: a container on a default bridge network, Docker Desktop on macOS or Windows, or WSL2 in its default NAT mode can't put a broadcast on the LAN.
- Targets with Wake-on-LAN enabled in firmware and armed by the OS. `wol_list_reference` with topic `prerequisites` has the Windows, Linux, and macOS settings.

### macOS: Local Network permission

On macOS 15 and later, sending a UDP broadcast or connecting to a LAN address needs Local Network access, and macOS grants it to the app that launched the server rather than to `node`:

| Launched from | Who holds the permission |
|:---|:---|
| Claude Desktop (the `.mcpb` bundle or a JSON config) | Claude Desktop. macOS asks once, and the grant covers every server it launches. |
| Apple's Terminal, or an SSH session | Allowed automatically, with no prompt. |
| A third-party terminal or editor (iTerm2, Ghostty, VS Code, Cursor, …) | That app, which gets the prompt. |
| A `launchd` daemon, or a process running as root | Allowed automatically. |
| A `launchd` agent | Blocked until granted. Run an always-on server as a daemon instead. |

Grant or check it under **System Settings > Privacy & Security > Local Network**. The first send can fail while the alert is pending, so `wol_wake_host` may return `socket_error`; retry after allowing. If that list shows a `node` entry rather than your client app, enable the `node` entry. A denied permission also makes `wol_check_host` read `no_answer`. Windows and Linux have no per-app gate. `wol_list_reference` with topic `sender-environment` covers the rest, including the macOS 15.5+ subnet exemption.

### Installation

1. **Clone the repository:**

```sh
git clone https://github.com/cyanheads/wakeonlan-mcp-server.git
```

2. **Navigate into the directory:**

```sh
cd wakeonlan-mcp-server
```

3. **Install dependencies:**

```sh
bun install
```

4. **Configure environment:**

```sh
cp .env.example .env
# edit .env and set WOL_HOSTS_FILE or WOL_HOSTS
```

## Configuration

| Variable | Description | Default |
|:---|:---|:---|
| `WOL_HOSTS_FILE` | Absolute path to the JSON hosts file; a leading `~/` expands to the home directory. Mutually exclusive with `WOL_HOSTS`. | none |
| `WOL_HOSTS` | The same JSON array inline, for single-host setups or clients where a file is awkward. Mutually exclusive with `WOL_HOSTS_FILE`. | none |
| `MCP_TRANSPORT_TYPE` | Transport: `stdio` or `http`. | `stdio` |
| `MCP_HTTP_HOST` | HTTP bind address. Anything but loopback requires `MCP_AUTH_MODE` `jwt` or `oauth`. | `127.0.0.1` |
| `MCP_HTTP_PORT` | HTTP server port. | `3010` |
| `MCP_AUTH_MODE` | Authentication: `none`, `jwt`, or `oauth`. | `none` |
| `MCP_ALLOWED_ORIGINS` | Comma-separated browser origins allowed on the HTTP endpoint. `*` is refused without `jwt` or `oauth`. | loopback origins |
| `MCP_SESSION_MODE` | HTTP session mode: `stateless`, `stateful`, or `auto`. | `stateless` |
| `MCP_LOG_LEVEL` | Log level (`debug`, `info`, `warning`, `error`, etc.). | `info` |
| `LOGS_DIR` | Directory for log files (Node.js only). | `<app-root>/logs` |
| `OTEL_ENABLED` | Enable [OpenTelemetry](https://github.com/cyanheads/mcp-ts-core/tree/main/docs/telemetry). | `false` |
| `MCP_USAGE_REPORTING` | Opt in to a daily summary of tool-call counts, failure types, and latency. Never includes argument values, results, or error messages. Respects `DO_NOT_TRACK`. See [Usage reports](#usage-reports). | unset (off) |

See [`.env.example`](./.env.example) for the full list of optional overrides.

### Usage reports

Usage reports are **off by default**. To opt in, set `MCP_USAGE_REPORTING` to a true value, such as `MCP_USAGE_REPORTING=true`. A nonblank `DO_NOT_TRACK` value other than `0`, `false`, `no`, or `off` keeps reports off even if you opt in.

Once a day and at shutdown, the server sends a summary to `https://telemetry.cyanheads.com/v1/reports` with tool-call counts, failure types, latency buckets, server, framework and runtime versions, transport, OS, and CPU architecture. It identifies the installation by a keyed hash of a random ID. Reports never include argument values, results, error messages, environment values, or hostnames. Set `MCP_USAGE_REPORTING_ENDPOINT` to use your own receiver. [Full report format](https://github.com/cyanheads/mcp-ts-core/blob/main/framework-skills/api-telemetry/SKILL.md#usage-reports).

### Host profiles

Profiles are a JSON array, read once at startup from `WOL_HOSTS_FILE` or `WOL_HOSTS`. Set one of the two: both set is a startup error, and neither set starts the server with no hosts, which `wol_list_hosts` explains. `WOL_HOSTS_FILE` must be absolute (after `~/` expansion), because a stdio server runs in the MCP client's working directory, and must name a regular file of at most 1 MiB: a directory, a pipe, or a device such as `/dev/stdin` is a startup error. Editing the profiles takes a restart.

```json
[
  {
    "alias": "gpu-box",
    "description": "Desktop with the training GPU; SSH on 22.",
    "mac": "00:00:5e:00:53:01",
    "address": "192.0.2.50"
  },
  {
    "alias": "nas",
    "mac": "00-00-5E-00-53-02",
    "address": "nas.home.arpa",
    "broadcast": "192.0.2.255",
    "check_port": 445,
    "secureon": "00:00:5e:00:53:ff"
  }
]
```

| Field | Required | Default | Rules |
|:---|:---|:---|:---|
| `alias` | yes | | 1–64 characters: a letter or digit, then letters, digits, `.`, `_`, or `-`. Unique, ignoring case. |
| `mac` | yes | | Colon, dash, Cisco dotted (`0000.5e00.5301`), or bare hex form. Group (multicast) and all-zero MACs are rejected. |
| `address` | no | | IPv4 (four decimal octets from 0 to 255 without leading zeros), IPv6, or a DNS hostname. Ignoring one trailing dot, the last hostname label cannot be all digits or `0x`/`0X` followed by zero or more hex digits. Without an address, wakes are unverified and checks fail. |
| `broadcast` | unless `address` is IPv4 | derived | The subnet's directed broadcast. `255.255.255.255`, `0.0.0.0`, and `224.0.0.0/4` are rejected. |
| `wol_port` | no | `9` | UDP destination port, 1–65535. |
| `check_port` | no | `22` | Listening TCP service, 1–65535, allowed through the firewall on the active network profile. Test while awake, for example with RDP (3389) or SMB (445) if enabled. |
| `secureon` | no | | 6-byte SecureOn password in MAC format. Never shown or logged. |
| `description` | no | | Operator note, up to 500 characters, returned by `wol_list_hosts`. |

An empty string leaves an optional text field (`address`, `broadcast`, `secureon`, `description`) unset. The server refuses to start, naming the entry and field, on an unknown key, an invalid value, a duplicate alias, or a profile with neither `broadcast` nor an IPv4 `address`. Whether this machine sits on a host's subnet is checked per call, not at startup, since interfaces change. `wol_list_reference` with topic `host-profiles` has an example per OS.

If a configured broadcast fails to match, `wol_list_hosts` suggests a value per affected alias when a local subnet covers its IPv4 address. The wake error includes `data.expected_broadcast` in that case. Verify the interface belongs to the target LAN before correcting or removing `broadcast` and restarting. If a VPN or another LAN reuses the range, run the server on the target LAN.

### HTTP exposure

A startup guard refuses any HTTP deployment that would let an unauthenticated caller reach the tools from beyond this machine, or from a web page through your browser. Stdio is unaffected.

| `MCP_HTTP_HOST` | Unauthenticated (`MCP_AUTH_MODE=none`) | `jwt` or `oauth` |
|:---|:---|:---|
| Loopback: `localhost`, `127.0.0.0/8`, `::1` | Serves, unless `MCP_ALLOWED_ORIGINS` contains `*` | Serves |
| Anything else (`0.0.0.0`, a LAN address, …) | Refuses to start | Serves |

`DEV_MCP_AUTH_BYPASS` counts as unauthenticated. With `MCP_ALLOWED_ORIGINS` unset, requests from non-loopback browser origins are rejected, so a web page can't drive a loopback endpoint through DNS rebinding; `*` turns that check off, which is why it needs auth. Host profiles are server-wide: every authenticated caller can wake the same hosts.

## Running the server

### Local development

- **Build and run the production version**:

  ```sh
  # One-time build
  bun run rebuild

  # Run the built server
  bun run start:http
  # or
  bun run start:stdio
  ```

- **Run checks and tests**:
  ```sh
  bun run devcheck  # Lints, formats, type-checks, and more
  bun run test      # Runs the test suite
  ```

### Docker

The image is Linux-only. It can wake hosts only when run with `--network host` (or on a macvlan network) on a Linux machine attached to their LAN, such as a Raspberry Pi, NAS, or home server that already runs Docker. On a default bridge network, `wol_wake_host` usually fails with `off_segment`. If the LAN and bridge address ranges overlap, a send can succeed inside the bridge without reaching the LAN. Docker Desktop on macOS and Windows runs containers in a VM, so its broadcasts can't reach the LAN in any network mode.

Pull the published multi-arch image (`linux/amd64`, `linux/arm64`):

```sh
docker pull ghcr.io/cyanheads/wakeonlan-mcp-server:latest
```

Or build it from a clone of this repository with `docker build -t ghcr.io/cyanheads/wakeonlan-mcp-server:latest .`. Then add it to your MCP client configuration on that machine. The [hosts file](#host-profiles) is mounted read-only from an absolute host path, and `WOL_HOSTS_FILE` names where it sits inside the container:

```json
{
  "mcpServers": {
    "wakeonlan-mcp-server": {
      "type": "stdio",
      "command": "docker",
      "args": [
        "run", "-i", "--rm",
        "--network", "host",
        "-v", "/path/to/hosts.json:/etc/wakeonlan/hosts.json:ro",
        "-e", "MCP_TRANSPORT_TYPE=stdio",
        "-e", "WOL_HOSTS_FILE=/etc/wakeonlan/hosts.json",
        "ghcr.io/cyanheads/wakeonlan-mcp-server:latest"
      ]
    }
  }
}
```

The container runs as the image's `bun` user (uid 1000), which must be able to read the hosts file. Without `MCP_TRANSPORT_TYPE=stdio` the image serves Streamable HTTP on port 3010, bound to loopback, which under host networking is the host's own; any other bind needs `MCP_AUTH_MODE` `jwt` or `oauth` (see [HTTP exposure](#http-exposure)). Logs go to `/var/log/wakeonlan-mcp-server`. OpenTelemetry peer dependencies are installed by default; build with `--build-arg OTEL_ENABLED=false` to omit them.

## Project structure

| Directory | Purpose |
|:---|:---|
| `src/index.ts` | `createApp()` entry point: registers the four tools, runs the HTTP exposure guard, and loads the host profiles. |
| `src/config` | `WOL_HOSTS_FILE` / `WOL_HOSTS` parsing and the HTTP exposure guard. |
| `src/mcp-server/tools` | Tool definitions (`*.tool.ts`), the shared `alias` input, and the static reference topics. |
| `src/services/hosts` | Host-profile loading, validation, MAC parsing, and alias lookup. |
| `src/services/lan` | Magic-packet construction, subnet resolution, the UDP send, and TCP probes. |
| `tests/` | Unit, integration, and fuzz tests against faked sockets, mirroring the `src/` structure. |

## Development guide

See [`CLAUDE.md`](./CLAUDE.md) for development guidelines and architectural rules. The short version:

- Handlers throw, framework catches — no `try/catch` in tool logic
- Use `ctx.log` for request-scoped logging; nothing persists, so `ctx.state` goes unused
- Register new tools in the `createApp()` arrays in `src/index.ts`
- Every OS boundary (sockets, interfaces, clock, platform, filesystem) is an injected seam: tests never open a real socket, and live checks run on loopback only

## Contributing

Issues are welcome. Run checks and tests before submitting:

```sh
bun run devcheck
bun run test
```

## License

This project is licensed under the Apache 2.0 License. See the [LICENSE](./LICENSE) file for details.
