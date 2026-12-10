import { createPiece, PieceCategory } from '@activepieces/pieces-framework';
import { createCustomApiCallAction } from '@activepieces/pieces-common';
import { KOM360_API, kom360Auth } from './lib/common/client';
import { proposePost } from './lib/actions/propose-post';
import { listPostsAwaitingApproval } from './lib/actions/list-posts-awaiting-approval';
import { getPostStatistics } from './lib/actions/get-post-statistics';

export const kom360 = createPiece({
  displayName: 'Kom360',
  description:
    'The memory of your community management, open to AI: post proposals with human approval, targets, statistics.',
  auth: kom360Auth,
  minimumSupportedRelease: '0.36.1',
  logoUrl: 'https://kom360.com/icon-512x512.png',
  categories: [PieceCategory.MARKETING],
  authors: ['meridian-synergy'],
  actions: [
    proposePost,
    listPostsAwaitingApproval,
    getPostStatistics,
    createCustomApiCallAction({
      baseUrl: () => KOM360_API,
      auth: kom360Auth,
      authMapping: async auth => ({ Authorization: `Bearer ${auth.secret_text}` }),
    }),
  ],
  triggers: [],
});
