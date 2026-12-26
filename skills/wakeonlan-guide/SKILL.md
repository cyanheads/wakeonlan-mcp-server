---
name: wakeonlan-guide
description: Gates for the wol_* tools. Covers when a wake is warranted versus a status check, how to read refused, no_answer, and not_reachable before calling a machine off or a wake failed, which wake-failure checks need a person at the target, and how a new host gets configured. Use when asked to wake or power on a LAN machine, check whether one is up, diagnose a Wake-on-LAN that did not work, or add a host for wol_wake_host.
license: Apache-2.0
metadata:
  author: cyanheads
  version: "1.2"
---

## Scope

- Wake and verify only, for hosts the operator configured. No tool powers a machine off, puts it to sleep, reboots it, or runs commands on it. Once a machine is up, SSH, RDP, or the user's own tooling does the work; putting it back to sleep is a job on the target itself.
- Packets go out from the machine this server runs on, to that machine's own LAN segment. It cannot wake a host across the internet or on another subnet, and a server inside a default-bridge container or WSL2 in NAT mode usually sees LAN hosts as off-segment. With overlapping ranges, `on_segment: true` can point to a virtual network instead.
- No keys or accounts. Profiles come from `WOL_HOSTS_FILE` or `WOL_HOSTS`, read once at startup. No tool adds, edits, or removes a profile.

## Identifiers

- **alias**: the only way to name a target. It comes from wol_list_hosts, or from the `unknown_host` error, which lists up to 20 configured aliases. Matching ignores case.
- **address** comes from wol_list_hosts. A wake echoes it as `probe.address` only when a probe ran.
- **check_port** identifies the service being checked (default 22, or for example 3389 for RDP or 445 for SMB on Windows). The service the user needs next may be different.
- **config_source / config_path** (wol_list_hosts): where the profiles live. `file` means the JSON file at `config_path`, `inline` means the `WOL_HOSTS` value in the MCP client's server config, and `none` means neither is set.

## Gates

1. **Check what the user wants.** Use wol_wake_host for a requested wake or work that needs the machine running. For a status check, wol_check_host sends no magic packet, but its TCP connection attempt can wake a machine through pattern matching or a Sleep Proxy. If the machine must stay asleep, avoid both tools. wol_list_hosts is passive and cannot tell you the power state.
2. **Treat a refusal as a response.** If `outcome` or `probe.last_outcome` is `refused`, check whether the service has started and whether the profile points at the right port. A refusal alone cannot establish the target’s identity or power state.
3. **Report what was sent.** `packets_sent` counts successful local sends. UDP gives no receipt. An `unverified` wake ran no probes.
4. **Give a slow boot time.** After `not_reachable` or `wait_disabled`, use wol_check_host with a positive wait (up to 55 seconds). It keeps checking through refusals and silence until a connection succeeds or the closing probe finishes. Report the final outcome and how many attempts ran. Each repeat wake sends three more broadcasts. Even a successful SSH probe can leave a pre-auth disconnect in the logs and count toward intrusion-prevention thresholds.
5. **Diagnose `no_answer` before inferring sleep.** Check the final `error_code` or `probe.last_error_code`. A lookup failure precedes any connection, so verify the name. A sleeping host may stop answering for its `.local` name. A timeout can also mean a late refusal, a firewall silently filtering an unused port, a VPN capturing the route, or denied macOS Local Network permission.
6. **Verify identity separately.** `open`, `awake`, and `already_awake` mean something accepted a connection. If that contradicts expectations, check for DHCP address reuse or stale DNS.

## Workflows

### Wake, then use the machine

1. Look up the alias with wol_list_hosts. Stop on `on_segment: false`. If the notice suggests a broadcast for the alias or an earlier `off_segment` error has `expected_broadcast`, verify the interface is on the target LAN. Correct or remove the broadcast and restart only if it is. Otherwise, a VPN or another LAN may reuse the range. Check the server’s placement with topic `sender-environment`.
2. wol_wake_host with the default window.
3. `awake` or `already_awake`: connect to `address`. If `check_port` is not the port you need (checked on 445, but you need SSH), that service can still be starting; retry the connection briefly before reporting it down.
4. For `not_reachable` or `wait_disabled`, follow the slow-boot and diagnostic gates above. For `no_address`, explain that confirmation needs an address in the profile.

### Diagnose a wake that didn't come up

1. Follow the recovery hint for sender errors such as `socket_error`. For persistent silence, read wol_list_reference topic `troubleshooting`. The tools can check subnet selection and TCP reachability. The operator must verify the wired MAC and actual packet arrival.
2. After checking the subnet, have the operator capture on the awake target’s wired interface during one authorized wol_wake_host call. It sends even if the port is open. Use the reference’s filter for the configured UDP port. Ask only whether the three packets arrived with the correct repeated MAC. Keep captures private because SecureOn can be visible.
3. If nothing arrives, check the capture setup and sender path. Arrival while awake leaves sleep-state delivery unproven. Walk the operator through link power, firmware, OS arming and Windows Fast Startup using `prerequisites` and `sleep-states`.

### Add or fix a host

1. Profiles change only where `config_source` points, and only with the user's go-ahead. A change loads when the MCP server restarts, which the user or the client does; no tool can. Until then wol_list_hosts and `unknown_host` show the old set.
2. Get the wired MAC, a stable address and a listening port allowed through the firewall on the active network profile. Prefer DHCP-reserved IPv4 with four decimal octets and no leading zeros so the server can derive the broadcast. A hostname needs an explicit broadcast. Its final label cannot be all digits or `0x`/`0X` with zero or more hex digits, even with a trailing dot. See topic `host-profiles`.
3. After restart, check while the target is awake. Look for `on_segment: true` in wol_list_hosts and `open` from wol_check_host. Resolve service or firewall issues first, then arm the target per `prerequisites` and `sleep-states` before testing a wake.
