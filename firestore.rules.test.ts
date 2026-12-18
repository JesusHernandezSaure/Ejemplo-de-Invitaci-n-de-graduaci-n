/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Tests)
 * Documents expected PERMISSION_DENIED vs ALLOW outcomes for /guests, /passes, and /admins.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: 'guests' | 'passes' | 'admins';
  operation: 'create' | 'get' | 'list' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOW';
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Guest Create',
    collection: 'guests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'keys().hasOnly() rejects extra field isVip'
  },
  {
    id: 2,
    name: 'Pre-Checked-In Forgery on Public RSVP',
    collection: 'guests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'create enforces status == confirmed and checkedInAt == null'
  },
  {
    id: 3,
    name: 'Backdated Timestamp Spoofing',
    collection: 'guests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'createdAt and updatedAt must equal request.time'
  },
  {
    id: 4,
    name: 'Orphaned Guest Without Pass',
    collection: 'guests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'existsAfter(/passes/{ticketId}) enforces atomic batch write'
  },
  {
    id: 5,
    name: 'Orphaned Pass Without Guest',
    collection: 'passes',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'existsAfter(/guests/{ticketId}) enforces atomic batch write'
  },
  {
    id: 6,
    name: 'Short Predictable Ticket ID',
    collection: 'guests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId requires length >= 16'
  },
  {
    id: 7,
    name: 'Resource Poisoning via Oversized String',
    collection: 'guests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'fullName.size() <= 100 and notes.size() <= 300 enforced'
  },
  {
    id: 8,
    name: 'Guest Count Overflow',
    collection: 'guests',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'guestsCount must be int between 1 and 4'
  },
  {
    id: 9,
    name: 'Public Guest List Scrape',
    collection: 'guests',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list strictly gated by isAdmin()'
  },
  {
    id: 10,
    name: 'PII Read by Non-Admin',
    collection: 'guests',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'allow get on /guests strictly gated by isAdmin()'
  },
  {
    id: 11,
    name: 'Unverified Admin Email Spoof',
    collection: 'guests',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'isBootstrappedAdmin requires email_verified == true'
  },
  {
    id: 12,
    name: 'Self-Promotion to Admin',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'allow create on /admins requires existing isAdmin()'
  }
];
