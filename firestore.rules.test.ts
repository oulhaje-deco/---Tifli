/**
 * Verification checklist for the "Dirty Dozen" adversarial payloads defined in security_spec.md
 * against DRAFT_firestore.rules / firestore.rules.
 *
 * Run against the Firebase Local Emulator with @firebase/rules-unit-testing if installed locally.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated read/write to /familles/famille-amir-2025', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email write (email_verified: false)', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'ID poisoning (/familles/bad id!)', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Owner spoofing on create (ownerUid != auth.uid)', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection (isAdmin: true)', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Non-member reading another family doc', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Partner modifying immutable ownerUid/createdAt', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Forged updatedAt timestamp != request.time', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Non-owner mutating allowedEmails', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Oversized memberUids/allowedEmails (> 10)', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Invalid updatedByRole value ("admin")', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Cross-user read of /users/{otherUid}', expected: 'PERMISSION_DENIED' },
] as const;
