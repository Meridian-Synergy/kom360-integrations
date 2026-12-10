import { Property } from '@activepieces/pieces-framework';
import { HttpMethod } from '@activepieces/pieces-common';
import { kom360Auth, kom360Request, organisationId } from './client';

type SocialAccount = { id: string; network: string; handle: string; label: string | null; state: string };

/** The social accounts of the key's organisation, archived ones left out by the API. */
export const socialAccountsProp = Property.MultiSelectDropdown({
  auth: kom360Auth,
  displayName: 'Social accounts',
  description: 'One variant of the post per account.',
  required: true,
  refreshers: [],
  options: async ({ auth }) => {
    if (!auth) return { disabled: true, options: [], placeholder: 'Connect your Kom360 key first' };
    const key = auth.secret_text;
    const org = await organisationId(key);
    const res = await kom360Request<{ social_accounts: SocialAccount[] }>(key, HttpMethod.GET, `/v1/organisations/${org}/social-accounts`);
    return {
      disabled: false,
      options: res.social_accounts.map(a => ({ label: `${a.network} @${a.handle}${a.label ? ` (${a.label})` : ''}`, value: a.id })),
    };
  },
});
