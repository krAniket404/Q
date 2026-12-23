import { backoff, isTransient, resilient, withTimeout } from '../src/lib/net';

const noSleep = () => Promise.resolve();

test('waiting has an end', async () => {
  jest.useFakeTimers();
  const p = withTimeout(new Promise(() => {}), 1000);
  const assertion = expect(p).rejects.toThrow('timeout');
  jest.advanceTimersByTime(1001);
  await assertion;
  jest.useRealTimers();
});

test('only failures that may pass are retried', () => {
  expect(isTransient({ message: 'Network request failed' })).toBe(true);
  expect(isTransient({ status: 503 })).toBe(true);
  expect(isTransient({ status: 429 })).toBe(true);
  expect(isTransient(new Error('timeout'))).toBe(true);
  expect(isTransient({ status: 401, message: 'JWT expired' })).toBe(false);
  expect(isTransient({ message: 'duplicate key value' })).toBe(false);
  expect(isTransient(null)).toBe(false);
});

test('each wait is longer than the last, with a ceiling, and never zero', () => {
  const mid = () => 0.5;
  const w = [0, 1, 2, 3, 4, 5, 6].map(a => backoff(a, 500, 8000, mid));
  for (let i = 1; i < w.length; i++) expect(w[i]).toBeGreaterThanOrEqual(w[i - 1]);
  expect(Math.max(...w)).toBeLessThanOrEqual(8000);
  expect(Math.min(...w)).toBeGreaterThan(0);
});

describe('resilient', () => {
  test('a call that works runs once', async () => {
    const fn = jest.fn().mockResolvedValue({ data: 1, error: null });
    expect(await resilient(fn, { sleep: noSleep })).toEqual({ data: 1, error: null });
    expect(fn).toHaveBeenCalledTimes(1);
  });
  test('a brief outage is retried, and the later success is returned', async () => {
    const fn = jest.fn().mockResolvedValueOnce({ error: { message: 'Network request failed' } }).mockResolvedValueOnce({ error: { status: 503 } }).mockResolvedValue({ data: 'ok', error: null });
    expect((await resilient(fn, { sleep: noSleep }) as any).data).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
  });
  test('a thrown network error is retried too', async () => {
    const fn = jest.fn().mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue({ data: 2, error: null });
    expect((await resilient(fn, { sleep: noSleep }) as any).data).toBe(2);
  });
  test('a real error (bad login, bad data) is not retried', async () => {
    const fn = jest.fn().mockResolvedValue({ error: { status: 401, message: 'JWT expired' } });
    expect((await resilient(fn, { sleep: noSleep }) as any).error.status).toBe(401);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  test('it gives up after the tries run out instead of looping', async () => {
    const fn = jest.fn().mockResolvedValue({ error: { message: 'network down' } });
    const r: any = await resilient(fn, { tries: 3, sleep: noSleep });
    expect(r.error.message).toBe('network down');
    expect(fn).toHaveBeenCalledTimes(3);
  });
});
