import { assertEquals } from 'jsr:@std/assert@1';
import { timingSafeEqual, sha256Hex } from './crypto.ts';

Deno.test('timingSafeEqual matches equal strings only', () => {
  assertEquals(timingSafeEqual('abc', 'abc'), true);
  assertEquals(timingSafeEqual('abc', 'abd'), false);
  assertEquals(timingSafeEqual('abc', 'ab'), false);
});

Deno.test('sha256Hex produces the known digest for "abc"', async () => {
  assertEquals(
    await sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});