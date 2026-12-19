const status = new Set(['pass', 'fail', 'not_checked']);
const impact = new Map([['info', 0], ['low', 1], ['medium', 2], ['high', 3]]);
const labelPattern = /^[a-z0-9][a-z0-9_.:-]{0,79}$/i;
export const READING_LIMIT = 10000;
function natural(v) { return typeof v === 'string' && v.trim().length > 0; }
export function validateReleaseInput(input, name = 'report') {
  if (!input || typeof input !== 'object' || input.schemaVersion !== 1 || !Array.isArray(input.checks)) {
    throw new TypeError(`${name}: expected schemaVersion 1 and a checks array`);
  }
  if (input.checks.length > READING_LIMIT) throw new RangeError(`${name}: at most ${READING_LIMIT} checks`);
  if (input.target != null && !natural(input.target)) throw new TypeError(`${name}: invalid target label`);
  if (input.score != null && (!Number.isFinite(input.score) || input.score < 0 || input.score > 100)) {
    throw new TypeError(`${name}: score must be between 0 and 100`);
  }
  const map = new Map();
  for (const item of input.checks) {
    if (!item || typeof item.id !== 'string' || !labelPattern.test(item.id) || !natural(item.title) || !status.has(item.status)) {
      throw new TypeError(`${name}: each check needs a stable ID, title and valid status`);
    }
    if (item.severity != null && !impact.has(item.severity)) throw new TypeError(`${name}: invalid severity`);
    if (map.has(item.id)) throw new TypeError(`${name}: duplicate check ID`);
    map.set(item.id, item);
  }
  return map;
}
function brief(c) {
  return c ? { status: c.status, ...(c.severity == null ? {} : { severity: c.severity }) } : null;
}
function compareOne(oldCheck, newCheck) {
  if (!newCheck) return 'no_longer_listed';
  if (newCheck.status === 'not_checked') return oldCheck?.status === 'not_checked' ? 'still_not_checked' : 'not_checked_now';
  if (newCheck.status === 'pass') {
    return oldCheck?.status === 'fail' ? 'fixed' : oldCheck?.status === 'pass' ? 'still_passes' : 'newly_verified';
  }
  if (!oldCheck || oldCheck.status === 'not_checked') return 'newly_detected';
  if (oldCheck.status === 'pass') return 'regression';
  const previous = impact.get(oldCheck.severity), current = impact.get(newCheck.severity);
  if (previous != null && current != null && previous !== current) return current > previous ? 'worse' : 'improved';
  return 'still_fails';
}

export function compareReleases(previous, current) {
  const old = validateReleaseInput(previous, 'before'), now = validateReleaseInput(current, 'after');
  if (previous.target && current.target && previous.target !== current.target) {
    throw new TypeError('Compare two reports for the same target label');
  }
  const changes = [];
  const totals = Object.fromEntries([
    'fixed','regression','worse','improved','newly_detected','still_fails','newly_verified','still_passes',
    'no_longer_listed','not_checked_now','still_not_checked',
  ].map((k) => [k, 0]));
  for (const id of [...new Set([...old.keys(), ...now.keys()])].sort()) {
    const before = old.get(id), after = now.get(id), change = compareOne(before, after);
    totals[change]++;
    changes.push({ id, title: (after ?? before).title, change, before: brief(before), after: brief(after) });
  }
  const comparableCoverage = old.size > 0 && old.size === now.size && [...old].every(([id, before]) => {
    const after = now.get(id);
    return after && before.status !== 'not_checked' && after.status !== 'not_checked';
  });
  const priorScore = previous.score ?? null, currentScore = current.score ?? null;
  return {
    schemaVersion: 1,
    target: current.target ?? previous.target ?? null,
    totals,
    score: { before: priorScore, after: currentScore, comparableCoverage, delta: comparableCoverage && priorScore !== null && currentScore !== null ? currentScore - priorScore : null },
    changes,
  };
}
