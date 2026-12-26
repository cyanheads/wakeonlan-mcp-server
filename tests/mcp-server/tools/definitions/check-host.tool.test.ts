/**
 * @fileoverview wol_check_host on faked sockets and a virtual clock: open,
 * refused, silent, and unreachable outcomes on both surfaces, darwin guidance
 * through the injected platform, and the unknown_host / no_address reasons.
 * @module tests/mcp-server/tools/definitions/check-host.tool.test
 */

import type { z } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode, type McpError } from '@cyanheads/mcp-ts-core/errors';
import { createMockContext, runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { wolCheckHost } from '@/mcp-server/tools/definitions/check-host.tool.js';
import { NO_PROFILES_HINT } from '@/mcp-server/tools/host-alias.js';
import { refusedGuidance } from '@/mcp-server/tools/text.js';
import {
  blocksText,
  contentText,
  errorOf,
  installHosts,
  installNoHosts,
  PROFILES,
  parseMarkdown,
  renderedLines,
  structuredOf,
} from '../../../helpers/fixtures.js';
import {
  coded,
  installLanFakes,
  LATENCY,
  type LanFakeOptions,
} from '../../../helpers/lan-fakes.js';

type CheckInput = z.input<typeof wolCheckHost.input>;
type CheckOutput = z.output<typeof wolCheckHost.output>;

const recoveryFor = (reason: string) =>
  wolCheckHost.errors?.find((entry) => entry.reason === reason)?.recovery;

async function check(input: CheckInput, lan: LanFakeOptions = {}) {
  const fakes = installLanFakes(lan);
  const result = await runToolContract(wolCheckHost, input);
  return { fakes, result, structured: structuredOf(result), text: contentText(result) };
}

async function checkFailure(input: CheckInput, lan: LanFakeOptions = {}) {
  const fakes = installLanFakes(lan);
  try {
    await wolCheckHost.handler(
      wolCheckHost.input.parse(input),
      createMockContext({ errors: wolCheckHost.errors }),
    );
  } catch (error) {
    return { fakes, error: error as McpError };
  }
  throw new Error('Expected wol_check_host to fail');
}

beforeEach(async () => {
  await installHosts(Object.values(PROFILES));
});

describe('wol_check_host — outcomes on both surfaces', () => {
  it('stops on open, reporting only the last latency and no stale code', async () => {
    const { structured, text, fakes } = await check(
      { alias: 'NAS', wait_for_s: ' 055 ' },
      { tcp: { 'nas.home.arpa': ['unreachable', 'refused', 'silent', 'open'] } },
    );
    expect(structured).toEqual({
      alias: 'nas',
      address: 'nas.home.arpa',
      check_port: 445,
      attempts: 4,
      elapsed_ms: 6004,
      outcome: 'open',
      reachable: true,
      latency_ms: 4,
    });
    expect(text).toContain('Attempts:** 4');
    expect(text).toContain('Elapsed:** 6004 ms');
    expect(text).toContain('Latency:** 4 ms');
    expect(text).not.toContain('EHOSTUNREACH');
    expect(fakes.udp.sockets).toHaveLength(0);
  });

  it('connects on a closing probe after a short wait', async () => {
    const { structured, text } = await check(
      { alias: 'gpu-box', wait_for_s: 1 },
      { tcp: { '192.0.2.50': ['refused', { kind: 'open', afterMs: 2400 }] } },
    );
    expect(structured).toMatchObject({
      attempts: 2,
      elapsed_ms: 3400,
      latency_ms: 2400,
      outcome: 'open',
    });
    expect(text).toContain('3400 ms');
  });
  it('makes one TCP attempt without UDP and never reports raw resolver errors', async () => {
    const { result, fakes, structured } = await check(
      { alias: 'nas' },
      { tcpFallback: { kind: 'error', error: coded('ENOTFOUND', 'private resolver message') } },
    );
    expect(structured).toMatchObject({ outcome: 'no_answer', reachable: false });
    expect(JSON.stringify(result)).not.toContain('private resolver message');
    expect(fakes.tcp.connects).toHaveLength(1);
    expect(fakes.udp.sockets).toHaveLength(0);
  });

  it('open: reachable, with latency', async () => {
    const { structured, text, fakes } = await check(
      { alias: 'gpu-box' },
      { tcp: { '192.0.2.50': ['open'] } },
    );
    expect(structured).toEqual({
      alias: 'gpu-box',
      address: '192.0.2.50',
      check_port: 22,
      reachable: true,
      outcome: 'open',
      latency_ms: LATENCY.open,
      attempts: 1,
      elapsed_ms: 4,
    });
    expect(structured).not.toHaveProperty('port');
    expect(fakes.tcp.connects.map((c) => `${c.host}:${c.port}`)).toEqual(['192.0.2.50:22']);
    expect(fakes.tcp.connects[0]?.socket.destroyCount).toBe(1);
    expect(fakes.udp.sockets).toHaveLength(0);
    expect(text).toContain('## `gpu-box`: open');
    expect(text).toContain('192.0.2.50:22');
    expect(text).toContain(`${LATENCY.open} ms`);
  });

  it("refused: not reachable, with latency and the refused guidance, on the profile's check_port", async () => {
    const { structured, text } = await check(
      { alias: 'nas' },
      { tcp: { 'nas.home.arpa': ['refused'] } },
    );
    expect(structured).toEqual({
      alias: 'nas',
      address: 'nas.home.arpa',
      check_port: 445,
      reachable: false,
      outcome: 'refused',
      latency_ms: LATENCY.refused,
      attempts: 1,
      elapsed_ms: 2,
      guidance: refusedGuidance('nas.home.arpa', 445),
    });
    expect(text).toContain('nas.home.arpa:445');
    expect(text).toContain(`> ${refusedGuidance('nas.home.arpa', 445)}`);
  });

  it('silent: no_answer after the 2.5 s timeout, with no latency and wake guidance', async () => {
    const { structured, fakes } = await check(
      { alias: 'gpu-box' },
      { tcp: { '192.0.2.50': ['silent'] } },
    );
    expect(structured).toMatchObject({
      alias: 'gpu-box',
      reachable: false,
      outcome: 'no_answer',
    });
    expect(structured).not.toHaveProperty('latency_ms');
    const guidance = String((structured as { guidance?: string }).guidance);
    expect(guidance).toContain('192.0.2.50:22');
    expect(guidance).toContain('wol_wake_host');
    expect(guidance).toContain('wol_check_host');
    expect(fakes.clock.now() - 50_000).toBe(2500);
    expect(fakes.tcp.connects[0]?.socket.destroyCount).toBe(1);
  });

  it('unreachable: no_answer as soon as the error arrives, without waiting out the timeout', async () => {
    const { structured, fakes } = await check(
      { alias: 'gpu-box' },
      { tcp: { '192.0.2.50': ['unreachable'] } },
    );
    expect(structured).toMatchObject({ outcome: 'no_answer', reachable: false });
    expect(fakes.clock.now() - 50_000).toBe(LATENCY.unreachable);
  });

  it('classifies a multi-address refusal hidden behind a timed-out first attempt as refused', async () => {
    const aggregate = Object.assign(
      new AggregateError([coded('ETIMEDOUT'), coded('ECONNREFUSED')], 'connect failed'),
      { code: 'ETIMEDOUT' },
    );
    const { structured } = await check(
      { alias: 'nas' },
      { tcp: { 'nas.home.arpa': [{ kind: 'error', error: aggregate, afterMs: 40 }] } },
    );
    expect(structured).toMatchObject({ outcome: 'refused', latency_ms: 40 });
  });

  it('appends the Local Network note to no_answer guidance on darwin only', async () => {
    const linux = await check({ alias: 'gpu-box' }, { tcp: { '192.0.2.50': ['silent'] } });
    const darwin = await check(
      { alias: 'gpu-box' },
      { tcp: { '192.0.2.50': ['silent'] }, platform: 'darwin' },
    );
    const win32 = await check(
      { alias: 'gpu-box' },
      { tcp: { '192.0.2.50': ['silent'] }, platform: 'win32' },
    );
    const onLinux = String(linux.structured.guidance);
    const onDarwin = String(darwin.structured.guidance);
    expect(onDarwin.startsWith(onLinux)).toBe(true);
    expect(onDarwin.length).toBeGreaterThan(onLinux.length);
    expect(onDarwin).toContain('Local Network');
    expect(onDarwin).toContain('sender-environment');
    expect(String(win32.structured.guidance)).toBe(onLinux);
  });

  it('keeps refused guidance free of the darwin note', async () => {
    const { structured } = await check(
      { alias: 'nas' },
      { tcp: { 'nas.home.arpa': ['refused'] }, platform: 'darwin' },
    );
    expect(structured.guidance).toBe(refusedGuidance('nas.home.arpa', 445));
  });

  it('brackets an IPv6 address before the port', async () => {
    const { structured, text } = await check(
      { alias: 'v6-box' },
      { tcp: { '2001:db8::50': ['silent'] } },
    );
    expect(structured).toMatchObject({ address: '2001:db8::50', check_port: 22 });
    expect(String(structured.guidance)).toContain('[2001:db8::50]:22');
    expect(text).toContain('[2001:db8::50]:22');
  });

  it('resolves the alias case-insensitively', async () => {
    const { structured } = await check({ alias: 'GPU-BOX' }, { tcp: { '192.0.2.50': ['open'] } });
    expect(structured).toMatchObject({ alias: 'gpu-box' });
  });

  it('probes a host on no local subnet, since checking needs no broadcast', async () => {
    const { structured, fakes } = await check(
      { alias: 'cabin-pc' },
      { tcp: { '198.51.100.20': ['open'] } },
    );
    expect(structured).toMatchObject({ reachable: true });
    expect(fakes.interfaceReads).toBe(0);
  });
});

describe('wol_check_host — input', () => {
  it('warns that a TCP check can trigger a wake even though it sends no magic packet', () => {
    expect(wolCheckHost.description).toContain('no magic packet');
    expect(wolCheckHost.description).toContain('can wake');
  });

  it.each(['', 'gpu box', '-gpu', 'a'.repeat(65), 'gpu\r\nbox'])(
    'rejects the malformed alias %j as InvalidParams without probing',
    async (alias) => {
      const { result, fakes } = await check({ alias });
      expect(errorOf(result).code).toBe(JsonRpcErrorCode.InvalidParams);
      expect(fakes.tcp.connects).toHaveLength(0);
    },
  );

  it('takes no port input and rejects one, so it cannot probe an arbitrary port', () => {
    expect(Object.keys(wolCheckHost.input.shape)).toEqual(['alias', 'wait_for_s']);
    expect(wolCheckHost.input.safeParse({ alias: 'gpu-box', port: 3389 }).success).toBe(false);
  });

  it.each([
    ['address', '192.0.2.99'],
    ['check_port', 3389],
  ])(
    'rejects a raw %s alongside the alias on the contract path, probing nothing',
    async (key, value) => {
      expect(wolCheckHost.input.safeParse({ alias: 'gpu-box', [key]: value }).success).toBe(false);
      const { result, fakes } = await check({ alias: 'gpu-box', [key]: value } as CheckInput);
      expect(errorOf(result)).toMatchObject({
        code: JsonRpcErrorCode.InvalidParams,
        data: { reason: 'invalid_arguments' },
      });
      expect(fakes.tcp.connects).toHaveLength(0);
    },
  );
});

describe('wol_check_host — errors', () => {
  it.each([
    [1700, 1],
    [2200, 2],
    [5000, 3],
  ])('cancels a wait or active socket at %d ms', async (at, attempts) => {
    const fakes = installLanFakes();
    const controller = new AbortController();
    fakes.clock.schedule(at, () => controller.abort());
    const result = await runToolContract(
      wolCheckHost,
      { alias: 'nas', wait_for_s: 3 },
      { context: { signal: controller.signal } },
    );
    expect(errorOf(result).code).toBe(JsonRpcErrorCode.RequestCancelled);
    expect(contentText(result)).toMatch(/cancel|abort/i);
    expect(fakes.tcp.connects).toHaveLength(attempts);
    expect(fakes.tcp.connects.every((c) => c.socket.destroyCount === 1)).toBe(true);
    expect(fakes.clock.pending).toBe(0);
    expect(fakes.udp.sockets).toHaveLength(0);
  });

  it('unknown_host: lists the configured aliases with the contract recovery', async () => {
    const { result, fakes } = await check({ alias: 'nope' });
    expect(errorOf(result)).toMatchObject({
      code: JsonRpcErrorCode.NotFound,
      data: {
        reason: 'unknown_host',
        alias: 'nope',
        configured_aliases: Object.values(PROFILES).map((p) => p.alias),
        configured_count: Object.values(PROFILES).length,
        recovery: { hint: recoveryFor('unknown_host') },
      },
    });
    expect(fakes.tcp.connects).toHaveLength(0);
  });

  it('unknown_host: switches to the setup hint when no profiles are configured', async () => {
    installNoHosts();
    const { error } = await checkFailure({ alias: 'gpu-box' });
    expect(error.data).toMatchObject({
      reason: 'unknown_host',
      configured_count: 0,
      recovery: { hint: NO_PROFILES_HINT },
    });
  });

  it('no_address: refuses a profile with nothing to probe', async () => {
    const { result, fakes } = await check({ alias: 'printer' });
    const error = errorOf(result);
    expect(error).toMatchObject({
      code: JsonRpcErrorCode.ConfigurationError,
      data: {
        reason: 'no_address',
        alias: 'printer',
        recovery: { hint: recoveryFor('no_address') },
      },
    });
    expect(error.message).toContain('printer');
    expect(fakes.tcp.connects).toHaveLength(0);
  });

  it('returns both error reasons as dual-surface envelopes on the contract path', async () => {
    for (const [alias, reason] of [
      ['nope', 'unknown_host'],
      ['printer', 'no_address'],
    ] as const) {
      const { result } = await check({ alias });
      expect(result.isError).toBe(true);
      expect(errorOf(result).data).toMatchObject({ reason });
      expect(contentText(result)).toContain(`reason ${reason}`);
      expect(contentText(result)).toContain(String(recoveryFor(reason)));
    }
  });

  it('unknown_host: quotes the requested and every listed alias as a code span in content[], structuredContent unchanged', async () => {
    await installHosts([
      { ...PROFILES.gpuBox, alias: 'nas._x_' },
      { ...PROFILES.gpuBox, alias: 'gpu-box.lan' },
      { ...PROFILES.printer, alias: 'a.-_b_.c' },
    ]);
    const { result } = await check({ alias: 'nope' });
    const message =
      'No host profile has the alias "nope". Configured aliases: nas._x_, gpu-box.lan, a.-_b_.c.';
    expect(errorOf(result)).toEqual({
      code: JsonRpcErrorCode.NotFound,
      message,
      data: {
        reason: 'unknown_host',
        alias: 'nope',
        configured_aliases: ['nas._x_', 'gpu-box.lan', 'a.-_b_.c'],
        configured_count: 3,
        recovery: { hint: recoveryFor('unknown_host') },
      },
    });
    const text = contentText(result);
    expect(renderedLines(text)[0]).toBe(
      'Error: No host profile has the alias "`nope`". Configured aliases: `nas._x_`, `gpu-box.lan`, `a.-_b_.c`.',
    );
    expect(parseMarkdown(text).textLines[0]).toBe(`Error: ${message}`);
  });

  it('no_address: quotes the alias as a code span in content[], structuredContent unchanged', async () => {
    await installHosts([{ ...PROFILES.printer, alias: 'prn._x_' }]);
    const { result } = await check({ alias: 'prn._x_' });
    const message = 'The profile for "prn._x_" has no address to probe.';
    expect(errorOf(result)).toEqual({
      code: JsonRpcErrorCode.ConfigurationError,
      message,
      data: {
        reason: 'no_address',
        alias: 'prn._x_',
        recovery: { hint: recoveryFor('no_address') },
      },
    });
    const text = contentText(result);
    expect(renderedLines(text)[0]).toBe(
      'Error: The profile for "`prn._x_`" has no address to probe.',
    );
    expect(parseMarkdown(text).textLines[0]).toBe(`Error: ${message}`);
  });

  it('rejects with an abort when cancelled mid-probe, destroying the socket', async () => {
    const fakes = installLanFakes({ tcp: { '192.0.2.50': ['silent'] } });
    const controller = new AbortController();
    fakes.clock.schedule(700, () => controller.abort());
    const ctx = createMockContext({ errors: wolCheckHost.errors, signal: controller.signal });
    await expect(
      wolCheckHost.handler(wolCheckHost.input.parse({ alias: 'gpu-box' }), ctx),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(fakes.tcp.connects[0]?.socket.destroyed).toBe(true);
  });
});

describe('wol_check_host — format()', () => {
  const render = (output: CheckOutput) => blocksText(wolCheckHost.format?.(output) ?? []);

  it('renders every field, guidance as a blockquote', () => {
    const text = render({
      alias: 'nas',
      address: 'nas.home.arpa',
      check_port: 445,
      reachable: false,
      outcome: 'refused',
      latency_ms: 12,
      attempts: 3,
      elapsed_ms: 4012,
      guidance: 'Line one.\nLine two.',
    });
    for (const value of ['## `nas`: refused', 'nas.home.arpa:445', 'no', '12 ms']) {
      expect(text).toContain(value);
    }
    expect(text).toContain('> Line one.\n> Line two.');
  });

  it('renders the alias heading as a code span that reads back exactly', async () => {
    await installHosts([{ ...PROFILES.gpuBox, alias: 'nas._x_' }]);
    const { structured, text } = await check(
      { alias: 'nas._x_' },
      { tcp: { '192.0.2.50': ['open'] } },
    );
    expect(structured).toMatchObject({ alias: 'nas._x_', outcome: 'open' });
    expect(renderedLines(text)[0]).toBe('## `nas._x_`: open');
    expect(parseMarkdown(text).headings).toEqual(['nas._x_: open']);
  });

  it('renders reachable as yes for an open port', () => {
    const output: CheckOutput = {
      alias: 'gpu-box',
      address: '192.0.2.50',
      check_port: 22,
      reachable: true,
      outcome: 'open',
      latency_ms: 3,
      attempts: 1,
      elapsed_ms: 3,
    };
    expect(render(output)).toContain('yes');
  });
});
