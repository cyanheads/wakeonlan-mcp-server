/**
 * @fileoverview `toolContractSuite` conformance for all four tools: schema,
 * handler, output parse, format(), enrichment, and the dual-surface error
 * envelope, on faked sockets, interfaces, and a virtual clock.
 * @module tests/integration/tools-contract.int.test
 */

import { JsonRpcErrorCode } from '@cyanheads/mcp-ts-core/errors';
import { runToolContract } from '@cyanheads/mcp-ts-core/testing';
import { createMockContext, toolContractSuite } from '@cyanheads/mcp-ts-core/testing/vitest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { wolCheckHost } from '@/mcp-server/tools/definitions/check-host.tool.js';
import { wolListHosts } from '@/mcp-server/tools/definitions/list-hosts.tool.js';
import { wolListReference } from '@/mcp-server/tools/definitions/list-reference.tool.js';
import { wolWakeHost } from '@/mcp-server/tools/definitions/wake-host.tool.js';
import { initLanService } from '@/services/lan/lan-service.js';
import type { Clock } from '@/services/lan/types.js';
import {
  contentText,
  errorOf,
  installHosts,
  installNoHosts,
  PROFILES,
  parseMarkdown,
  structuredOf,
} from '../helpers/fixtures.js';
import { coded, createLanFakes, installLanFakes, type TcpBehavior } from '../helpers/lan-fakes.js';

/** Per-host probe scripts: each alias lands in a different result state. */
const TCP: Record<string, readonly TcpBehavior[]> = {
  '192.0.2.50': ['open'], // gpu-box: already awake
  'nas.home.arpa': ['silent', 'open'], // nas: wakes on the first poll
  '2001:db8::50': ['refused'], // v6-box: on, wrong port
  '198.51.100.20': ['open'], // cabin-pc: off-segment, but probeable
};

const aborted = () => {
  const controller = new AbortController();
  controller.abort();
  return controller.signal;
};

beforeEach(async () => {
  await installHosts(Object.values(PROFILES));
  installLanFakes({ tcp: TCP });
});

it('qualifies recovery when a host has neither an address nor a matching broadcast', async () => {
  await installHosts([{ ...PROFILES.printer, broadcast: '203.0.113.255' }]);
  const input = { alias: 'printer' };
  const wake = await runToolContract(wolWakeHost, input);
  const check = await runToolContract(wolCheckHost, input);
  for (const [result, reason, qualifier] of [
    [wake, 'off_segment', 'if the profile has an address'],
    [check, 'no_address', 'if the broadcast matches'],
  ] as const) {
    expect(errorOf(result).data).toMatchObject({
      reason,
      recovery: { hint: expect.stringContaining(qualifier) },
    });
    expect(contentText(result)).toContain(qualifier);
  }
});

describe.each([wolCheckHost, wolWakeHost])('$name probe contract', (tool) => {
  const wake = tool === wolWakeHost;
  it('keeps macOS permission advice for a lookup error', async () => {
    installLanFakes({
      platform: 'darwin',
      tcpFallback: { kind: 'error', error: coded('ENOTFOUND') },
    });
    const result = await runToolContract(tool, { alias: 'nas' });
    expect(contentText(result)).toMatch(/\.local.*Local Network/);
  });

  it('never assigns a full timer duration to an immediate system timeout', async () => {
    installLanFakes({ tcpFallback: { kind: 'error', error: coded('ETIMEDOUT') } });
    const result = await runToolContract(tool, { alias: 'nas' });
    expect(contentText(result)).not.toContain('after 2.5 s');
  });
  const delayed = { kind: 'refused', afterMs: 2019 } as const;

  it('recognizes a delayed Windows refusal on the single or closing probe', async () => {
    installLanFakes({ platform: 'win32', tcpFallback: delayed });
    const result = await runToolContract(tool, { alias: 'nas', ...(wake && { wait_for_s: 3 }) });
    expect(result.structuredContent).toMatchObject(
      wake
        ? {
            state: 'not_reachable',
            probe: { attempts: 3, last_outcome: 'refused' },
            elapsed_ms: 6519,
          }
        : { outcome: 'refused', latency_ms: 2019, attempts: 1 },
    );
    expect(contentText(result)).toContain('refused');
    expect(contentText(result)).toContain('rejected');
    expect(contentText(result)).not.toContain('machine is on');
  });

  it.each([
    ['silent', undefined, 'firewall'],
    ['unreachable', 'EHOSTUNREACH', 'network'],
    [{ kind: 'error', error: coded('ENOTFOUND') }, 'ENOTFOUND', 'DHCP'],
    [{ kind: 'error', error: coded('EAI_AGAIN') }, 'EAI_AGAIN', 'DHCP'],
    [
      { kind: 'error', error: Object.assign(coded('ESYSTEM'), { syscall: 'getaddrinfo' }) },
      'ESYSTEM',
      'DHCP',
    ],
    [{ kind: 'error', error: coded('ETIMEDOUT') }, 'ETIMEDOUT', 'firewall'],
    [{ kind: 'error', error: new Error('private failure') }, undefined, 'network'],
  ] as const)('distinguishes the final failure %j', async (last, code, hint) => {
    installLanFakes({
      tcp: { 'nas.home.arpa': [{ kind: 'error', error: coded('EACCES') }, 'refused', last] },
    });
    const result = await runToolContract(tool, { alias: 'nas', wait_for_s: 3 });
    const data = structuredOf(result);
    const text = contentText(result);
    expect(data).toMatchObject(
      wake
        ? { probe: { attempts: 3, last_outcome: 'no_answer' } }
        : { attempts: 3, outcome: 'no_answer' },
    );
    const field = wake ? 'probe.last_error_code' : 'error_code';
    if (code) {
      expect(data).toHaveProperty(field, code);
      expect(parseMarkdown(text).textLines.join(' ')).toContain(code);
    } else {
      expect(data).not.toHaveProperty(field);
    }
    expect(JSON.stringify(result)).not.toMatch(/EACCES|private failure/);
    expect(data.guidance).toContain(hint);
    expect(parseMarkdown(text).quotedLines).toEqual([data.guidance]);
    if (hint === 'firewall') {
      expect(data.guidance).toMatch(/3 s/);
      expect(data.guidance).toContain('check_port');
      expect(data.guidance).toContain('active network profile');
      expect(data.guidance).toContain('asleep');
    } else {
      expect(data.guidance).not.toMatch(/within|timed out|timeout/i);
    }
    if (hint === 'DHCP') expect(data.guidance).toMatch(/resolve.*before.*connect.*\.local/);
  });

  it.each([' 002 ', '0', '55', '  ', ''])(
    'accepts wait_for_s %j with a mixed-case alias',
    async (wait_for_s) => {
      const fakes = installLanFakes({ tcpFallback: 'silent' });
      const result = await runToolContract(tool, { alias: 'NAS', wait_for_s });
      const window = wait_for_s.trim() ? Number(wait_for_s) : wake ? 30 : 0;
      expect(result.structuredContent).toMatchObject({
        alias: 'nas',
        elapsed_ms: wake && !window ? 1000 : window * 1000 + (wake ? 4000 : 2500),
      });
      expect(fakes.tcp.connects.length).toBe(wake && !window ? 0 : Math.ceil(window / 2) + 1);
      expect(fakes.udp.sockets).toHaveLength(wake ? 1 : 0);
    },
  );

  it.each(['56', '-1', '+2', '2.0', '1e1', '０', '2 0', 'soon', true, false, 56, 0.5, -1])(
    'rejects wait_for_s %j before opening sockets',
    async (wait_for_s) => {
      const fakes = installLanFakes();
      const result = await runToolContract(tool, { alias: 'nas', wait_for_s });
      expect(errorOf(result)).toMatchObject({
        code: JsonRpcErrorCode.InvalidParams,
        data: { reason: 'invalid_arguments' },
      });
      expect(contentText(result)).toContain('wait_for_s');
      expect(fakes.tcp.connects).toHaveLength(0);
      expect(fakes.udp.sockets).toHaveLength(0);
    },
  );
});

toolContractSuite(wolWakeHost, {
  success: [
    {
      name: 'already_awake',
      input: { alias: 'gpu-box' },
      expected: { state: 'already_awake', packets_sent: 3 },
    },
    { name: 'awake', input: { alias: 'nas' }, expected: { state: 'awake', secureon_set: true } },
    {
      name: 'not_reachable with refused guidance',
      input: { alias: 'v6-box', wait_for_s: 3 },
      expected: {
        state: 'not_reachable',
        probe: { address: '2001:db8::50', port: 22, attempts: 3, last_outcome: 'refused' },
      },
    },
    {
      name: 'unverified: no address',
      input: { alias: 'printer' },
      expected: { state: 'unverified', unverified_reason: 'no_address' },
    },
    {
      name: 'unverified: wait disabled, alias matched case-insensitively',
      input: { alias: 'GPU-BOX', wait_for_s: 0 },
      expected: { alias: 'gpu-box', state: 'unverified', unverified_reason: 'wait_disabled' },
    },
    {
      name: 'a blank wait_for_s from a form client takes the default',
      input: { alias: 'gpu-box', wait_for_s: '' },
      expected: { state: 'already_awake' },
      assert: (result) => {
        expect(contentText(result)).toContain('## `gpu-box`: already_awake');
      },
    },
  ],
  errors: [
    {
      name: 'unknown_host',
      input: { alias: 'missing' },
      code: JsonRpcErrorCode.NotFound,
      reason: 'unknown_host',
    },
    {
      name: 'off_segment (derived)',
      input: { alias: 'cabin-pc' },
      code: JsonRpcErrorCode.ConfigurationError,
      reason: 'off_segment',
    },
    {
      name: 'off_segment (configured)',
      input: { alias: 'lab' },
      code: JsonRpcErrorCode.ConfigurationError,
      reason: 'off_segment',
    },
    {
      name: 'malformed alias',
      input: { alias: '../gpu' },
      code: JsonRpcErrorCode.InvalidParams,
      reason: 'invalid_arguments',
    },
    {
      name: 'wait above the cap',
      input: { alias: 'gpu-box', wait_for_s: 56 },
      code: JsonRpcErrorCode.InvalidParams,
    },
    {
      name: 'cancelled',
      input: { alias: 'gpu-box' },
      code: JsonRpcErrorCode.RequestCancelled,
      context: { signal: aborted() },
    },
  ],
});

describe('with a UDP stack that refuses the send', () => {
  beforeEach(() => {
    installLanFakes({ tcp: TCP, udp: { failSend: { nth: 2, error: coded('EACCES') } } });
  });

  toolContractSuite(wolWakeHost, {
    success: [],
    errors: [
      {
        name: 'socket_error',
        input: { alias: 'gpu-box' },
        code: JsonRpcErrorCode.ServiceUnavailable,
        reason: 'socket_error',
      },
    ],
  });
});

describe('while a wake of the same host is still running', () => {
  /** Sleeps that never elapse: they end only when their signal aborts. */
  const heldClock: Clock = {
    now: () => 0,
    sleep: (_ms, signal) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(signal.reason), { once: true });
      }),
  };
  let release: AbortController;
  let running: Promise<unknown>;

  beforeEach(() => {
    const fakes = createLanFakes({ tcp: { '192.0.2.50': ['silent'] } });
    initLanService({ ...fakes.deps, clock: heldClock });
    release = new AbortController();
    // Holds gpu-box in its pre-probe until afterEach aborts it.
    running = Promise.resolve(
      wolWakeHost.handler(
        wolWakeHost.input.parse({ alias: 'gpu-box' }),
        createMockContext({ errors: wolWakeHost.errors, signal: release.signal }),
      ),
    ).catch(() => undefined);
  });

  afterEach(async () => {
    release.abort();
    await running;
  });

  toolContractSuite(wolWakeHost, {
    success: [],
    errors: [
      {
        name: 'wake_in_progress',
        input: { alias: 'GPU-BOX' },
        code: JsonRpcErrorCode.Conflict,
        reason: 'wake_in_progress',
      },
    ],
  });
});

toolContractSuite(wolCheckHost, {
  success: [
    { name: 'open', input: { alias: 'gpu-box' }, expected: { outcome: 'open', reachable: true } },
    {
      name: 'refused',
      input: { alias: 'v6-box' },
      expected: { outcome: 'refused', reachable: false },
    },
    {
      name: 'no_answer',
      input: { alias: 'lab' },
      expected: { outcome: 'no_answer', reachable: false },
    },
    {
      name: 'off-segment hosts still probe',
      input: { alias: 'cabin-pc' },
      expected: { outcome: 'open' },
    },
  ],
  errors: [
    {
      name: 'unknown_host',
      input: { alias: 'missing' },
      code: JsonRpcErrorCode.NotFound,
      reason: 'unknown_host',
    },
    {
      name: 'no_address',
      input: { alias: 'printer' },
      code: JsonRpcErrorCode.ConfigurationError,
      reason: 'no_address',
    },
    { name: 'malformed alias', input: { alias: 'gpu box' }, code: JsonRpcErrorCode.InvalidParams },
    {
      name: 'cancelled',
      input: { alias: 'gpu-box' },
      code: JsonRpcErrorCode.RequestCancelled,
      context: { signal: aborted() },
    },
  ],
});

toolContractSuite(wolListHosts, {
  success: [
    {
      name: 'lists every configured host with totalCount and the off-segment notice',
      input: {},
      assert: (result) => {
        expect(result.structuredContent).toMatchObject({
          totalCount: Object.values(PROFILES).length,
          config_source: 'inline',
        });
        const notice = (result.structuredContent as { notice?: string }).notice;
        expect(String(notice)).toMatch(/\b2 of 7\b/);
      },
    },
  ],
});

describe('with no host profiles configured', () => {
  beforeEach(() => {
    installNoHosts();
  });

  toolContractSuite(wolListHosts, {
    success: [
      {
        name: 'returns the zero page with totalCount 0 and the setup notice',
        input: {},
        expected: { hosts: [], config_source: 'none' },
        assert: (result) => {
          expect(result.structuredContent).toMatchObject({ totalCount: 0 });
          expect(result.structuredContent).toHaveProperty('notice');
        },
      },
    ],
  });

  toolContractSuite(wolWakeHost, {
    success: [],
    errors: [
      {
        name: 'unknown_host',
        input: { alias: 'gpu-box' },
        code: JsonRpcErrorCode.NotFound,
        reason: 'unknown_host',
      },
    ],
  });
});

toolContractSuite(wolListReference, {
  success: [
    {
      name: 'packet-format',
      input: { topic: 'packet-format' },
      expected: { topic: 'packet-format' },
    },
    {
      name: 'host-profiles',
      input: { topic: 'host-profiles' },
      expected: { topic: 'host-profiles' },
    },
    {
      name: 'sender-environment',
      input: { topic: 'sender-environment' },
      expected: { topic: 'sender-environment' },
    },
  ],
  errors: [
    {
      name: 'unknown topic',
      input: { topic: 'nope' } as never,
      code: JsonRpcErrorCode.InvalidParams,
    },
  ],
});
