import { expect, it } from 'vitest';
import { CONTACT_SUBJECT, FORMSPREE_ENDPOINT, sendContact } from '../../src/lib/contact';

const replying = (status: number) => (async () => new Response('{}', { status })) as unknown as typeof fetch;

it('posts the form to Formspree asking for JSON and reports sent on 2xx', async () => {
  const calls: [string, RequestInit][] = [];
  const fake = (async (url: string, init: RequestInit) => {
    calls.push([url, init]);
    return new Response('{"ok":true}', { status: 200 });
  }) as unknown as typeof fetch;
  const data = new FormData();
  data.set('email', 'a@b.co');

  expect(await sendContact(FORMSPREE_ENDPOINT, data, fake)).toBe('sent');
  expect(calls).toHaveLength(1);
  expect(calls[0][0]).toBe('https://formspree.io/f/xeagbqrp');
  expect(calls[0][1].method).toBe('POST');
  expect(new Headers(calls[0][1].headers).get('Accept')).toBe('application/json');
  expect(calls[0][1].body).toBe(data);
});

it.each([422, 403, 500])('reports failed on HTTP %i', async (status) => {
  expect(await sendContact(FORMSPREE_ENDPOINT, new FormData(), replying(status))).toBe('failed');
});

it('reports failed when the network throws', async () => {
  const offline = (async () => {
    throw new TypeError('offline');
  }) as unknown as typeof fetch;
  expect(await sendContact(FORMSPREE_ENDPOINT, new FormData(), offline)).toBe('failed');
});

it('pins the mail subject', () => {
  expect(CONTACT_SUBJECT).toBe('New message from diudiuus.github.io');
});
