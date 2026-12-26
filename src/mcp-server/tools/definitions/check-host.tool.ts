/**
 * @fileoverview wol_check_host — probe a configured host's TCP check
 * port, without sending a magic packet.
 * @module mcp-server/tools/definitions/check-host.tool
 */

import { tool, z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { escapeMarkdownInline } from '@cyanheads/mcp-ts-core/utils';
import { getHostRegistry } from '@/services/hosts/host-registry.js';
import {
  FINAL_PROBE_TIMEOUT_MS,
  getLanService,
  POLL_INTERVAL_MS,
  PROBE_TIMEOUT_MS,
} from '@/services/lan/lan-service.js';
import { aliasInput, NO_PROFILES_HINT, unknownHostDetails } from '../host-alias.js';
import { aliasSpan, blockquote, hostPort, noAnswerGuidance, refusedGuidance } from '../text.js';
import { MAX_WAIT_S, waitForSeconds } from '../wait-for-s.js';

const FINAL_PROBE_TIMEOUT_S = FINAL_PROBE_TIMEOUT_MS / 1000;

export const wolCheckHost = tool('wol_check_host', {
  title: 'Check Host',
  description: `Check a host by alias from wol_list_hosts. Its profile must include an address. Each probe closes the connection without sending application data. This tool sends no magic packet, but a TCP connection to the check port (default 22) can wake a host configured to wake on network traffic. Check once or set wait_for_s to follow a slow boot after wol_wake_host. Only open means reachable. A refused connection was actively rejected. A no_answer result can indicate sleep, firewall filtering, a lookup failure or another network error. A single or final probe waits up to ${FINAL_PROBE_TIMEOUT_S} seconds.`,
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: true },
  auth: ['wol:read'],
  input: z.object({
    alias: aliasInput,
    wait_for_s: waitForSeconds(0).describe(
      `Seconds to wait for open (0–${MAX_WAIT_S}, default 0 for one probe). A positive window probes immediately, every ${POLL_INTERVAL_MS / 1000} seconds inside the window and once at its end unless already open. In-window probes get up to ${PROBE_TIMEOUT_MS / 1000} seconds or the remaining time, whichever is shorter. Allow wait_for_s + ${FINAL_PROBE_TIMEOUT_S} seconds.`,
    ),
  }),
  output: z.object({
    alias: z.string().describe('Canonical alias as configured.'),
    address: z.string().describe('Address probed, as configured (hostname or IP).'),
    check_port: z.number().int().describe("TCP port probed: the profile's check_port."),
    reachable: z.boolean().describe('True only when the connection opened (outcome open).'),
    attempts: z.number().int().describe('Total TCP probes, including the first.'),
    elapsed_ms: z.number().int().describe('Total check duration in ms, including waits.'),
    error_code: z
      .string()
      .optional()
      .describe(
        'System error code if the final no_answer probe supplied one. A probe timer expiry has no code.',
      ),
    outcome: z
      .enum(['open', 'refused', 'no_answer'])
      .describe(
        'Final probe outcome. open: connected. refused: actively rejected. no_answer: timeout, lookup failure or other network error.',
      ),
    latency_ms: z
      .number()
      .int()
      .optional()
      .describe(
        'Time in ms from the start of the final probe to its answer. Present for open and refused.',
      ),
    guidance: z.string().optional().describe('Next step, present for refused and no_answer.'),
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
      reason: 'no_address',
      code: JsonRpcErrorCode.ConfigurationError,
      when: 'The profile has no address, so there is nothing to probe.',
      severity: 'notice',
      recovery:
        "This host's profile has no address to probe. wol_wake_host can send packets without confirmation if the broadcast matches a local interface. Confirming it needs an address added to the profile and a server restart; wol_list_reference with topic host-profiles has the format.",
    },
  ],

  async handler(input, ctx) {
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
    const { alias, address, check_port } = profile;
    if (address === undefined) {
      throw ctx.fail(
        'no_address',
        `The profile for "${alias}" has no address to probe.`,
        { alias },
        { literals: [alias] },
      );
    }

    const lan = getLanService();
    const startedAt = lan.now();
    const { attempts, last: result } = await lan.check(
      address,
      check_port,
      input.wait_for_s,
      ctx.signal,
    );
    const elapsed_ms = Math.round(lan.now() - startedAt);
    ctx.log.info('Probed host', { alias, check_port, attempts, outcome: result.outcome });

    let guidance: string | undefined;
    if (result.outcome === 'refused') guidance = refusedGuidance(address, check_port);
    if (result.outcome === 'no_answer') {
      guidance = noAnswerGuidance(
        result.failure,
        address,
        check_port,
        input.wait_for_s,
        lan.platform,
      );
      if (result.failure === 'timeout')
        guidance = `If you just woke the host, retry wol_check_host with wait_for_s. If it is asleep, use wol_wake_host. ${guidance}`;
    }

    return {
      alias,
      address,
      check_port,
      attempts,
      elapsed_ms,
      ...(result.outcome === 'no_answer' && result.errorCode && { error_code: result.errorCode }),
      reachable: result.outcome === 'open',
      outcome: result.outcome,
      ...(result.outcome !== 'no_answer' && { latency_ms: result.latencyMs }),
      ...(guidance !== undefined && { guidance }),
    };
  },

  format: (result) => {
    const lines = [
      `## ${aliasSpan(result.alias)}: ${result.outcome}`,
      `- **Probed:** ${hostPort(result.address, result.check_port)} (TCP)`,
      `- **Attempts:** ${result.attempts}`,
      `- **Elapsed:** ${result.elapsed_ms} ms`,
      `- **reachable:** ${result.reachable ? 'yes' : 'no'}`,
    ];
    if (result.error_code !== undefined)
      lines.push(`- **Error code:** ${escapeMarkdownInline(result.error_code)}`);
    if (result.latency_ms !== undefined) lines.push(`- **Latency:** ${result.latency_ms} ms`);
    if (result.guidance !== undefined) lines.push('', blockquote(result.guidance));
    return [{ type: 'text', text: lines.join('\n') }];
  },
});
