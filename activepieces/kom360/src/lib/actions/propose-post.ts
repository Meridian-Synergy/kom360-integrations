import { createAction, Property } from '@activepieces/pieces-framework';
import { HttpMethod } from '@activepieces/pieces-common';
import { kom360Auth, kom360Request, organisationId, stableHash } from '../common/client';
import { socialAccountsProp } from '../common/props';

export const proposePost = createAction({
  auth: kom360Auth,
  name: 'propose_post',
  displayName: 'Propose a post',
  description:
    'Sends a post proposal to Kom360, one variant per social account. It arrives to review: a person approves, asks for changes or rejects it in the Kom360 App. No planned time is sent, so it never leaves without approval. Key right: posts.',
  props: {
    title: Property.ShortText({ displayName: 'Title', description: 'Internal title of the post (200 characters at most).', required: true }),
    text: Property.LongText({ displayName: 'Text', description: 'Starting text of every variant.', required: true }),
    accounts: socialAccountsProp,
    format: Property.StaticDropdown({
      displayName: 'Format',
      required: false,
      defaultValue: 'text',
      options: {
        options: [
          { label: 'Text', value: 'text' },
          { label: 'Image', value: 'image' },
          { label: 'Carousel', value: 'carousel' },
          { label: 'PDF carousel', value: 'carousel_pdf' },
          { label: 'Short video', value: 'short' },
          { label: 'Reel', value: 'reel' },
          { label: 'Poll', value: 'poll' },
        ],
      },
    }),
    source_url: Property.ShortText({ displayName: 'Source URL', description: 'The article or page the post comes from.', required: false }),
    note: Property.LongText({ displayName: 'Note for the reviewer', required: false }),
  },
  async run(context) {
    const key = context.auth.secret_text;
    const { title, text, accounts, format, source_url, note } = context.propsValue;
    const body = {
      title: title.slice(0, 200),
      ...(source_url ? { source_url } : {}),
      variants: (accounts as string[]).map(id => ({
        social_account_id: id,
        format: format ?? 'text',
        text,
        ...(note ? { note } : {}),
      })),
    };
    const org = await organisationId(key);
    // Same run, same content: a retried step replays the first answer.
    return kom360Request(key, HttpMethod.POST, `/v1/organisations/${org}/posts`, {
      body,
      idempotencyKey: `activepieces-${context.run.id}-${stableHash(JSON.stringify(body))}`,
    });
  },
});
