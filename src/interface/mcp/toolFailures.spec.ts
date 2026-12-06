import { PatrolTechApiError } from '@patroltech/agent-capabilities';
import { describe, expect, it } from 'vitest';
import { backendRejectionKind } from '../../application/proposals/backendRejection.js';
import { describeThrownFailure } from './toolFailures.js';

const report = { sessionRejected: false, failedStatus: 402, unreachable: false };

/** Un 402 de límite de plan con el `message` del backend en inglés y nombrando el plan. */
const planLimit = () =>
  new PatrolTechApiError(402, '/api/v1/checkpoints', {
    code: 'CHECKPOINT_LIMIT_REACHED',
    resource: 'checkpoints',
    limit: 25,
    current: 25,
    message: 'Checkpoint limit reached for the Starter plan (25). Upgrade to add more.',
  });

describe('describeThrownFailure con un 402 de límite de plan', () => {
  it.each(['write', 'read'] as const)(
    'en español escribe el límite desde code/resource/limit, sin repetir el message en inglés (%s)',
    (operation) => {
      const failure = describeThrownFailure(planLimit(), report, {
        language: 'es',
        urls: {},
        operation,
      });

      expect(failure.kind).toBe('backend_402');
      expect(failure.message).toContain('límite de checkpoints');
      expect(failure.message).toContain('25');
      expect(failure.message).not.toMatch(/limit reached|Starter|Upgrade/i);
    }
  );

  it('sin `resource`, el recurso sale del `code` (en español)', () => {
    const error = new PatrolTechApiError(402, '/api/v1/locations', {
      code: 'LOCATION_LIMIT_REACHED',
      limit: 3,
      message: 'Location limit reached for your plan.',
    });

    const failure = describeThrownFailure(error, report, {
      language: 'es',
      urls: {},
      operation: 'write',
    });

    expect(failure.message).toContain('límite de ubicaciones');
    expect(failure.message).toContain('3');
    expect(failure.message).not.toMatch(/limit reached/i);
  });

  it('en inglés tampoco repite el message del backend (nombra el plan)', () => {
    const failure = describeThrownFailure(planLimit(), report, {
      language: 'en',
      urls: {},
      operation: 'write',
    });

    expect(failure.message).toContain('checkpoints limit');
    expect(failure.message).not.toMatch(/Starter|Upgrade/);
  });

  it('se clasifica como rechazo de límite de plan', () => {
    expect(backendRejectionKind(planLimit())).toBe('plan_limit');
  });
});

describe('describeThrownFailure con un 4xx sin code conocido', () => {
  it('en español no repite un message del backend en inglés', () => {
    const error = new PatrolTechApiError(400, '/api/v1/routes/r1', {
      message: 'Route is inactive',
    });

    const failure = describeThrownFailure(
      error,
      { ...report, failedStatus: 400 },
      {
        language: 'es',
        urls: {},
        operation: 'write',
      }
    );

    expect(failure.kind).toBe('backend_400');
    expect(failure.message).not.toContain('Route is inactive');
  });
});
