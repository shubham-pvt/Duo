import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));

test('firestore.rules includes default deny catch-all and rules_version 2', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2'/);
  assert.match(rulesContent, /match\s*\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/);
});

test('every collection in firebase-blueprint.json has a matching rules block', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 7);
  for (const p of paths) {
    const firstSegment = p.split('/').filter(Boolean)[0];
    assert.ok(
      rulesContent.includes(`match /${firstSegment}/`),
      `Missing match block for collection /${firstSegment}`
    );
  }
});

test('enforces verified email, strict key checks, and PII isolation', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesContent, /match\s+\/private\/info\s*\{[\s\S]*allow\s+get:\s*if\s+isOwner\(userId\)/);
  assert.match(rulesContent, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesContent, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
});

test('never performs get() or exists() lookups inside allow list blocks', () => {
  const listMatches = [...rulesContent.matchAll(/allow\s+list:\s*if\s*([^;]+);/g)];
  assert.ok(listMatches.length >= 6);
  for (const m of listMatches) {
    assert.doesNotMatch(m[1], /\b(get|exists)\s*\(/, `Found DB read inside allow list: ${m[0]}`);
  }
});

test('tasks and calendarEvents list rules align with memberIds queries and enforce private isolation on write', () => {
  assert.match(
    rulesContent,
    /match \/tasks\/\{taskId\}[\s\S]*allow list: if isSignedIn\(\) && request\.auth\.uid in resource\.data\.memberIds;/
  );
  assert.match(
    rulesContent,
    /match \/calendarEvents\/\{eventId\}[\s\S]*allow list: if isSignedIn\(\) && request\.auth\.uid in resource\.data\.memberIds;/
  );
  assert.match(
    rulesContent,
    /data\.visibility == 'shared' \|\| \(data\.memberIds\.size\(\) == 1 && data\.memberIds\[0\] == data\.ownerId\)/
  );
});

test('partnerMessages enforces couple membership, image data-URI bounds, and recipient-only read update', () => {
  assert.match(
    rulesContent,
    /match \/partnerMessages\/\{messageId\}[\s\S]*allow list: if isSignedIn\(\) && request\.auth\.uid in resource\.data\.memberIds;/
  );
  assert.match(rulesContent, /data\.imageDataUrl\.size\(\) <= 250000/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(\['read'\]\)/);
});

test('users rules validate profile bio, avatarDataUrl, bannerDataUrl, bannerPreset, and presence bounds', () => {
  assert.match(rulesContent, /data\.bio\.size\(\) <= 240/);
  assert.match(rulesContent, /data\.avatarDataUrl\.size\(\) <= 70000/);
  assert.match(rulesContent, /data\.bannerDataUrl\.size\(\) <= 150000/);
  assert.match(rulesContent, /data\.bannerPreset\.size\(\) <= 32/);
  assert.match(rulesContent, /data\.isOnline is bool/);
  assert.match(rulesContent, /data\.lastSeenMs is int && data\.lastSeenMs >= 0/);
});

test('calls and candidates enforce couple membership, strict bounds, and action-based status transitions', () => {
  assert.match(rulesContent, /match \/calls\/\{coupleCode\}/);
  assert.match(rulesContent, /data\.status in \['ringing', 'active', 'ended', 'declined'\]/);
  assert.match(rulesContent, /data\.offerSdp\.size\(\) <= 32000/);
  assert.match(rulesContent, /match \/candidates\/\{candidateId\}[\s\S]*allow list: if isSignedIn\(\) && request\.auth\.uid in resource\.data\.memberIds;/);
});


