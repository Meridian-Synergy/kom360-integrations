import { createAction, Property } from '@activepieces/pieces-framework';
import { HttpMethod } from '@activepieces/pieces-common';
import { kom360Auth, kom360Request, organisationId } from '../common/client';

export const getPostStatistics = createAction({
  auth: kom360Auth,
  name: 'get_post_statistics',
  displayName: 'Get post statistics',
  description:
    'Posts published over a period with their latest recorded metrics, ranked. A metric never measured stays null: Kom360 never invents a number. Key right: read.',
  props: {
    from: Property.DateTime({ displayName: 'From', required: true }),
    to: Property.DateTime({ displayName: 'To', description: 'Excluded.', required: true }),
    sort: Property.StaticDropdown({
      displayName: 'Rank by',
      required: false,
      defaultValue: 'views',
      options: {
        options: ['views', 'reactions', 'comments', 'shares', 'clicks', 'engagement'].map(v => ({ label: v, value: v })),
      },
    }),
    limit: Property.Number({ displayName: 'Maximum posts', description: '500 at most.', required: false, defaultValue: 50 }),
  },
  async run(context) {
    const key = context.auth.secret_text;
    const org = await organisationId(key);
    const { from, to, sort, limit } = context.propsValue;
    return kom360Request(key, HttpMethod.GET, `/v1/organisations/${org}/stats/posts`, {
      query: {
        from: new Date(from).toISOString(),
        to: new Date(to).toISOString(),
        sort: sort ?? 'views',
        limit: String(Math.min(Math.max(Number(limit ?? 50), 1), 500)),
      },
    });
  },
});
