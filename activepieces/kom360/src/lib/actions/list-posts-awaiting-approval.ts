import { createAction, Property } from '@activepieces/pieces-framework';
import { HttpMethod } from '@activepieces/pieces-common';
import { kom360Auth, kom360Request, organisationId } from '../common/client';

type Variant = {
  id: string;
  version: number;
  status: string;
  scheduled_at: string | null;
  awaiting_approval: boolean;
  will_publish_without_approval: boolean;
  account: { network: string; handle: string };
};
type Post = { id: string; title: string; variants: Variant[] };

export const listPostsAwaitingApproval = createAction({
  auth: kom360Auth,
  name: 'list_posts_awaiting_approval',
  displayName: 'List posts awaiting approval',
  description:
    'Lists the post variants that wait for a human decision (proposed or revised), with the link to open each one in the Kom360 App. Key right: read.',
  props: {
    limit: Property.Number({ displayName: 'Maximum posts', description: '500 at most.', required: false, defaultValue: 100 }),
  },
  async run(context) {
    const key = context.auth.secret_text;
    const org = await organisationId(key);
    const limit = Math.min(Math.max(Number(context.propsValue.limit ?? 100), 1), 500);
    const res = await kom360Request<{ posts: Post[]; total: number }>(key, HttpMethod.GET, `/v1/organisations/${org}/posts`, {
      query: { status: 'proposed,revised', limit: String(limit) },
    });
    const variants = res.posts.flatMap(post =>
      post.variants
        .filter(v => v.awaiting_approval)
        .map(v => ({
          post_id: post.id,
          title: post.title,
          variant_id: v.id,
          version: v.version,
          status: v.status,
          network: v.account.network,
          handle: v.account.handle,
          scheduled_at: v.scheduled_at,
          will_publish_without_approval: v.will_publish_without_approval,
          url: `https://app.kom360.com/posts/${post.id}`,
        })),
    );
    return { count: variants.length, variants };
  },
});
