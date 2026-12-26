/**
 * @fileoverview wol_wake_host — send Wake-on-LAN magic packets to a configured
 * host, then wait for its TCP check port to answer.
 * @module mcp-server/tools/definitions/wake-host.tool
 */

import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { escapeMarkdownInline } from '@cyanheads/mcp-ts-core/utils';
import { getHostRegistry } from '@/services/hosts/host-registry.js';
import {
  FINAL_PROBE_TIMEOUT_MS,
  getLanService,
  PACKET_COUNT,
  POLL_INTERVAL_MS,
  PROBE_TIMEOUT_MS,
} from '@/services/lan/lan-service.js';
import type { WakeResult } from '@/services/lan/types.js';
import { aliasInput, NO_PROFILES_HINT, unknownHostDetails } from '../host-alias.js';
import {
  aliasSpan,
  BROADCAST_RECOVERY,
  blockquote,
  flattenLine,
  hostPort,
  noAnswerGuidance,
  refusedGuidance,
} from '../text.js';
import { MAX_WAIT_S, waitForSeconds } from '../wait-for-s.js';

const DEFAULT_WAIT_S = 30;
const POLL_INTERVAL_S = POLL_INTERVAL_MS / 1000;
const PROBE_TIMEOUT_S = PROBE_TIMEOUT_MS / 1000;
const FINAL_PROBE_TIMEOUT_S = FINAL_PROBE_TIMEOUT_MS / 1000;
/** The pre-probe and closing probe are outside the requested wait window. */
const OVERRUN_S = PROBE_TIMEOUT_S + FINAL_PROBE_TIMEOUT_S;

const DARWIN_SOCKET_HINT =
  'On macOS 15 and later, the user must allow Local Network access for the app that launched this server (System Settings > Privacy & Security > Local Network); the first send after that prompt appears can fail before it is answered. Retry wol_wake_host once access is allowed, and call wol_list_reference with topic sender-environment if it still fails.';

type SentResult = Extract<WakeResult, { kind: 'sent' }>;

/** Guidance for the states that leave the agent a next step. */
function wakeGuidance(
  result: SentResult,
  context: { broadcast: string; waitForS: number; wolPort: number; platform: NodeJS.Platform },
): string | undefined {
  if (result.state === 'unverified') {
    return result.unverifiedReason === 'no_address'
      ? "Packets sent, but this host's profile has no address, so the wake cannot be confirmed. Add an address to the profile to enable confirmation; call wol_list_reference with topic host-profiles for the format."
      : 'Packets sent without checking because wait_for_s is 0. Call wol_check_host with wait_for_s to wait for a slow boot without sending more magic packets.';
  }
  if (result.state !== 'not_reachable') return;
  const { address, port } = result.probe;
  if (result.probeFailure === 'refused') return refusedGuidance(address, port);
  const diagnosis = noAnswerGuidance(
    result.probeFailure,
    address,
    port,
    context.waitForS,
    context.platform,
  );
  const next =
    result.probeFailure === 'timeout'
      ? ' For a slow boot, call wol_check_host with wait_for_s. If it never answers, call wol_list_reference with topic troubleshooting.'
      : '';
  return `Sent ${PACKET_COUNT} packets to ${context.broadcast}:${context.wolPort}. ${diagnosis}${next}`;
}

export const wolWakeHost = tool('wol_wake_host', {
  title: 'Wake Host',
  description: `Send Wake-on-LAN magic packets to a configured host by alias from wol_list_hosts. The MAC, broadcast address, and ports come from the operator's profile. If no interface matches the configured broadcast or a broadcast cannot be derived (on_segment false), nothing is sent. Probe once, send ${PACKET_COUNT} packets, then re-probe every ${POLL_INTERVAL_S} seconds until the check port opens or wait_for_s elapses, with one last probe when it elapses. Allow ${PROBE_TIMEOUT_S} seconds before sending and ${FINAL_PROBE_TIMEOUT_S} seconds for the last probe. The probe and wait budget is wait_for_s + ${OVERRUN_S} seconds. States are already_awake (connected before sending, all packets still sent), awake (connected after sending, with time_to_answer_ms as an upper bound on when the port opened), not_reachable (no connection) or unverified (no address or wait_for_s was 0). A no_answer result can reflect sleep, firewall filtering, lookup failure or other network errors. For a slow boot use wol_check_host with wait_for_s.`,
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true,
  },
  auth: ['wol:wake'],
  input: z.object({
    alias: aliasInput,
    wait_for_s: waitForSeconds(DEFAULT_WAIT_S).describe(
      `Seconds to wait for the check port to open after the first packet (0–${MAX_WAIT_S}, default ${DEFAULT_WAIT_S}). 0 sends without checking. A last probe runs when the window ends unless already open. The probe and wait budget is wait_for_s + ${OVERRUN_S} seconds, at most ${MAX_WAIT_S + OVERRUN_S} seconds under a typical 60-second request timeout. Use wol_check_host for a longer boot.`,
    ),
  }),
  output: z.object({
    alias: z.string().describe('Canonical alias as configured.'),
    mac: z.string().describe('MAC address the packets carried, lowercase colon form.'),
    state: z
      .enum(['already_awake', 'awake', 'not_reachable', 'unverified'])
      .describe(
        'already_awake: the check port answered before the packets went out (they were still sent). awake: a probe after the packets connected, inside the window or at its end. not_reachable: no probe connected, the one at the end of the window included; the host may still be booting. unverified: no probe ran (see unverified_reason).',
      ),
    unverified_reason: z
      .enum(['wait_disabled', 'no_address'])
      .optional()
      .describe(
        'Why no probe ran. wait_disabled: wait_for_s was 0. no_address: the profile has no address (reported when both apply). Present only when state is unverified.',
      ),
    packets_sent: z
      .number()
      .int()
      .describe(`Magic packets sent (always ${PACKET_COUNT} on a returned result).`),
    broadcast: z.string().describe('Broadcast address the packets went to.'),
    wol_port: z.number().int().describe('UDP destination port the packets were sent to.'),
    interface: z.string().describe('Local network interface the packets were sent from.'),
    local_address: z.string().describe('Local IPv4 address the socket bound to.'),
    secureon_set: z
      .boolean()
      .describe(
        "Whether the profile's SecureOn password was appended to the packets (never the password itself).",
      ),
    probe: z
      .object({
        address: z.string().describe('Host address probed, as configured (hostname or IP).'),
        port: z.number().int().describe("The profile's TCP check port."),
        attempts: z.number().int().describe('Probes made, counting the one before the packets.'),
        last_outcome: z
          .enum(['open', 'refused', 'no_answer'])
          .describe(
            'Outcome of the last probe. open: connected. refused: actively rejected. no_answer: timeout, lookup failure or other network error.',
          ),
        last_error_code: z
          .string()
          .optional()
          .describe(
            'System error code if the final no_answer probe supplied one. A probe timer expiry has no code.',
          ),
      })
      .optional()
      .describe("Probes of the host's check port; present unless state is unverified."),
    time_to_answer_ms: z
      .number()
      .int()
      .optional()
      .describe(
        `Time from the first packet to the confirmation poll that connected, in ms. Polls run every ${POLL_INTERVAL_S} seconds and once more when the window ends, so this is an upper bound on when the check port started answering. A successful closing probe runs past wait_for_s by up to ${FINAL_PROBE_TIMEOUT_S} seconds. Present only when state is awake.`,
      ),
    elapsed_ms: z.number().int().describe('Wall-clock time for the whole call, in ms.'),
    guidance: z
      .string()
      .optional()
      .describe('Next step, present when state is not_reachable or unverified.'),
  }),
  errors: [
    {
      reason: 'unknown_host',
      code: JsonRpcErrorCode.NotFound,
      when: 'The alias matches no configured profile.',
      severity: 'notice',
      recovery:
        'No host profile has that alias. Retry with one of the configured aliases this error lists, or call wol_list_hosts for the full list; a profile added after the server started loads only after a restart.',
    },
    {
      reason: 'off_segment',
      code: JsonRpcErrorCode.ConfigurationError,
      when: "The profile's broadcast address (configured or derived) is not the directed broadcast of any local interface, or no broadcast can be derived. Nothing is sent.",
      severity: 'warning',
      recovery:
        'Nothing was sent. No local interface matched. Call wol_check_host if the profile has an address to check. Waking it needs the server on a machine attached to that LAN, or a corrected broadcast in the profile; wol_list_reference with topic sender-environment covers the WSL2, VPN, and container setups that cause this.',
    },
    {
      reason: 'wake_in_progress',
      code: JsonRpcErrorCode.Conflict,
      when: 'Another wol_wake_host call for the same host is still running; one wake per host runs at a time. Nothing is sent.',
      retryable: true,
      severity: 'notice',
      recovery: `Another wol_wake_host call for this host is still running with a probe and wait budget of up to ${MAX_WAIT_S + OVERRUN_S} seconds. Call wol_check_host if the profile has an address, or retry wol_wake_host once that call has returned.`,
    },
    {
      reason: 'socket_error',
      code: JsonRpcErrorCode.ServiceUnavailable,
      when: 'Binding the UDP socket, enabling broadcast, or sending a packet failed. A partial send fails the call too; the error data carries how many packets went out.',
      retryable: true,
      recovery:
        'The local network stack refused the UDP send. Retry wol_wake_host once; if it fails again, call wol_list_reference with topic sender-environment for the platform permissions and network setups that block a broadcast send.',
    },
  ],

  async handler(input, ctx) {
    const lan = getLanService();
    const startedAt = lan.now();
    const registry = getHostRegistry();

    const profile = registry.find(input.alias);
    if (!profile) {
      const { message, data, literals } = unknownHostDetails(input.alias, registry);
      throw ctx.fail(
        'unknown_host',
        message,
        {
          ...data,
          ...(data.configured_count === 0 && { recovery: { hint: NO_PROFILES_HINT } }),
        },
        { literals },
      );
    }
    const { alias } = profile;

    const segment = lan.resolveSegment(profile);
    if (!segment.ok) {
      const subnets =
        segment.localSubnets.map((s) => `${flattenLine(s.interface)} ${s.cidr}`).join(', ') ||
        'none';
      const { expected } = segment;
      const correction = expected
        ? ` The subnet on ${flattenLine(expected.interface)} containing ${profile.address} uses ${expected.broadcast}.`
        : '';
      const problem =
        segment.broadcast !== undefined
          ? `Broadcast ${segment.broadcast} for "${alias}" is not the directed broadcast of any local interface.`
          : `No broadcast for "${alias}" could be derived from its address ${profile.address}: it is not inside any local IPv4 subnet.`;
      throw ctx.fail(
        'off_segment',
        `${problem}${correction} Local IPv4 subnets compared: ${subnets}.`,
        {
          alias,
          ...(segment.broadcast !== undefined && { broadcast: segment.broadcast }),
          local_subnets: segment.localSubnets,
          ...(expected && {
            expected_broadcast: expected.broadcast,
            recovery: { hint: `Nothing was sent. ${BROADCAST_RECOVERY}` },
          }),
        },
        { literals: [alias] },
      );
    }

    const result = await lan.wake(profile, segment, input.wait_for_s, ctx.signal);
    if (result.kind === 'in_progress') {
      throw ctx.fail(
        'wake_in_progress',
        `A wake of "${alias}" is already running; only one wake of a host runs at a time, and nothing was sent.`,
        { alias },
        { literals: [alias] },
      );
    }
    if (result.kind === 'send_failed') {
      throw ctx.fail(
        'socket_error',
        `The UDP send failed at ${result.stage} after ${result.packetsSent} of ${PACKET_COUNT} packets${result.code !== undefined ? `: ${result.code}` : ''}.`,
        {
          alias,
          stage: result.stage,
          packets_sent: result.packetsSent,
          packets_planned: PACKET_COUNT,
          ...(result.code !== undefined && { code: result.code }),
          ...(lan.platform === 'darwin' && { recovery: { hint: DARWIN_SOCKET_HINT } }),
        },
      );
    }

    const guidance = wakeGuidance(result, {
      broadcast: segment.broadcast,
      waitForS: input.wait_for_s,
      wolPort: profile.wol_port,
      platform: lan.platform,
    });
    const probe = result.state === 'unverified' ? undefined : result.probe;
    ctx.log.info('Wake finished', { alias, state: result.state, attempts: probe?.attempts });

    return {
      alias,
      mac: profile.mac,
      state: result.state,
      ...(result.state === 'unverified' && { unverified_reason: result.unverifiedReason }),
      packets_sent: PACKET_COUNT,
      broadcast: segment.broadcast,
      wol_port: profile.wol_port,
      interface: segment.interface,
      local_address: segment.localAddress,
      secureon_set: profile.secureon !== undefined,
      ...(probe !== undefined && { probe }),
      ...(result.state === 'awake' && { time_to_answer_ms: result.timeToAnswerMs }),
      elapsed_ms: Math.round(lan.now() - startedAt),
      ...(guidance !== undefined && { guidance }),
    };
  },

  format: (result) => {
    const lines = [`## ${aliasSpan(result.alias)}: ${result.state}`];
    if (result.unverified_reason !== undefined) {
      lines.push(`- **Unverified reason:** ${result.unverified_reason}`);
    }
    if (result.probe !== undefined) {
      const { address, port, attempts, last_outcome } = result.probe;
      const connected =
        result.time_to_answer_ms !== undefined
          ? `, poll connected ${result.time_to_answer_ms} ms after the first packet (an upper bound on when the port came up; polls run every ${POLL_INTERVAL_S} s)`
          : '';
      lines.push(
        `- **Probe:** ${hostPort(address, port)} (TCP), ${attempts} attempt${attempts === 1 ? '' : 's'}, last outcome ${last_outcome}${connected}`,
      );
      if (result.probe.last_error_code !== undefined)
        lines.push(`- **Last error code:** ${escapeMarkdownInline(result.probe.last_error_code)}`);
    }
    lines.push(
      `- **Packets:** ${result.packets_sent} → ${result.broadcast}:${result.wol_port} via ${escapeMarkdownInline(flattenLine(result.interface))} (${result.local_address}), secureon_set: ${result.secureon_set ? 'yes' : 'no'}`,
      `- **MAC:** ${result.mac}`,
      `- **Elapsed:** ${result.elapsed_ms} ms`,
    );
    if (result.guidance !== undefined) lines.push('', blockquote(result.guidance));
    return [{ type: 'text', text: lines.join('\n') }];
  },
});
