/**
 * @fileoverview Text helpers for the tools' `content[]` rendering and the
 * guidance they share.
 * @module mcp-server/tools/text
 */

import { isIPv6 } from 'node:net';
import { escapeMarkdownInline, markdown } from '@cyanheads/mcp-ts-core/utils';
import { FINAL_PROBE_TIMEOUT_MS } from '@/services/lan/lan-service.js';
import type { ProbeFailure } from '@/services/lan/types.js';

/** A matching address range alone cannot establish which LAN the operator intended. */
export const BROADCAST_RECOVERY =
  "If this is the host's LAN, correct the profile's broadcast or remove it to derive the address, then restart the server. If a VPN or another network reuses that range, run the server on the host's LAN.";

/**
 * An alias as a Markdown code span. A CommonMark parse reads it back exactly,
 * and the raw text carries no backslash, so a model can copy it into `alias`
 * as shown; `escapeMarkdownInline` would write `nas.\_x\_`, which `alias`
 * rejects.
 */
export function aliasSpan(alias: string): string {
  return markdown().inlineCode(alias).build();
}

/** `address:port`, bracketing an IPv6 literal so the port stays unambiguous. */
export function hostPort(address: string, port: number): string {
  return isIPv6(address) ? `[${address}]:${port}` : `${address}:${port}`;
}

/**
 * Flatten line breaks to a space so an OS- or operator-supplied value stays on
 * its inline line. A line break is any Unicode mandatory break (UAX #14): CR,
 * LF, CRLF, VT, FF, NEL, LS, or PS; a renderer, or a model reading the text,
 * can start a new line at any of them.
 */
export function flattenLine(text: string): string {
  return text.replace(/[\n\v\f\r\u{85}\u{2028}\u{2029}]+/gu, ' ');
}

/**
 * Render text as a markdown blockquote, `> ` before every line, splitting at the
 * breaks {@link flattenLine} flattens. Each line is escaped so a CommonMark
 * parse reads the text back as written.
 */
export function blockquote(text: string): string {
  return text
    .split(/\r\n|[\n\v\f\r\u{85}\u{2028}\u{2029}]/u)
    .map((line) => `> ${escapeMarkdownInline(line)}`)
    .join('\n');
}

/** A rejection alone cannot identify the responder. */
export function refusedGuidance(address: string, port: number): string {
  return `The connection to ${hostPort(address, port)} was actively rejected. The service may not be listening yet, or a firewall may be rejecting connections. Confirm the profile's check_port with wol_list_hosts.`;
}

/** Only a real timeout supports a diagnosis of silence. */
export function noAnswerGuidance(
  failure: ProbeFailure,
  address: string,
  port: number,
  waitForS: number,
  platform: NodeJS.Platform,
): string {
  const permission =
    platform === 'darwin'
      ? ' On macOS 15 and later, check Local Network permission for the app that launched this server. Call wol_list_reference with topic sender-environment.'
      : '';
  if (failure === 'lookup') {
    return `The last probe could not resolve ${address} before connecting. Check the hostname or use a DHCP-reserved IPv4 address. A sleeping host may stop answering for its .local name.${permission}`;
  }
  const target = hostPort(address, port);
  if (failure === 'socket') {
    return `The last probe of ${target} failed before getting an answer. Check the profile address and network route from this server.${permission}`;
  }
  const timing =
    waitForS > 0 ? `after the ${waitForS} s window` : `(limit ${FINAL_PROBE_TIMEOUT_MS / 1000} s)`;
  return `The probe of ${target} timed out ${timing}. The host may be asleep or its firewall may be dropping probes. Choose a check_port with a listening service allowed through the firewall on the active network profile.${permission}`;
}
