/** The Formspree form that forwards messages to the owner's inbox (its address is public by design). */
export const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xeagbqrp';

/** Fixed mail subject so the messages are easy to find in the inbox. */
export const CONTACT_SUBJECT = 'New message from diudiuus.github.io';

export type SendResult = 'sent' | 'failed';

/** Posts the form and asks for JSON, so the visitor stays on the page. Never throws. */
export async function sendContact(
  endpoint: string,
  data: FormData,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: data,
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}
