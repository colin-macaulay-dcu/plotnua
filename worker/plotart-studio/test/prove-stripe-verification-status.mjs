import assert from 'node:assert/strict';
import { stripeRequirementSnapshot as snapshot, stripeDisplayStatus as status } from '../src/checkout.js';
const cases = [
  [{ details_submitted: true, requirements: { pending_verification: ['identity'], currently_due: ['identity'], disabled_reason: 'requirements.pending_verification' } }, { due: [], status: 'under_review' }],
  [{ details_submitted: true, requirements: { pending_verification: ['identity'], currently_due: ['identity', 'bank'] } }, { due: ['bank'], status: 'action_required' }],
  [{ details_submitted: true, requirements: { pending_verification: ['identity'], errors: [{ requirement: 'identity' }] } }, { due: [], status: 'action_required' }],
  [{ details_submitted: true, requirements: { disabled_reason: 'under_review' } }, { due: [], status: 'under_review' }],
  [{ details_submitted: true, requirements: { disabled_reason: 'rejected.fraud', pending_verification: ['identity'] } }, { due: [], status: 'not_ready' }],
  [{ details_submitted: true, requirements: {} }, { due: [], status: 'not_ready' }],
  [{ details_submitted: false, requirements: {} }, { due: [], status: 'setup_incomplete' }],
];
for (const [a, expected] of cases) assert.deepEqual(snapshot(a), expected);
assert.equal(status({ ready: true, account: { payouts_enabled: true, verification_status: 'under_review' } }), 'onboarded');
assert.equal(status({ ready: true, account: { payouts_enabled: false, verification_status: 'under_review' } }), 'under review by Stripe');
assert.equal(status({ ready: false, account: {} }), 'status not confirmed — refresh Stripe');
assert.equal(status({ ready: false, account: null }), 'not connected');
console.log('Stripe verification status checks passed');
