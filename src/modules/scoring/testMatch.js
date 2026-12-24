// Test (multi-day) match rules: up to 4 innings, declarations and the
// follow-on. Pure helpers over a match document so scoring.service stays
// readable. Limited-overs matches never reach this code.

export const TEST_MAX_INNINGS = 4;

export const isTestMatch = (match) =>
  (match?.format || '').toString().toLowerCase() === 'test';

const idOf = (value) => (value?._id || value)?.toString?.() || '';

const sortedInnings = (match) =>
  [...(match?.innings || [])].sort((a, b) => (a.inningsNumber || 0) - (b.inningsNumber || 0));

/** ICC Law 14.1.1 default lead by scheduled days. */
export const followOnThreshold = (match) => {
  const explicit = Number(match?.scoringRules?.followOnRuns);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const days = Number(match?.scoringRules?.testDays) || 5;
  if (days >= 5) return 200;
  if (days >= 3) return 150;
  if (days === 2) return 100;
  return 75;
};

/** Aggregate runs and innings played per team. */
export const teamTotals = (match) => {
  const totals = new Map();
  for (const inn of sortedInnings(match)) {
    const key = idOf(inn.battingTeam);
    if (!key) continue;
    const row = totals.get(key) || { runs: 0, innings: 0 };
    row.runs += Number(inn.totalRuns || 0);
    row.innings += 1;
    totals.set(key, row);
  }
  return totals;
};

/**
 * After innings 2 is completed: can the side that batted first enforce the
 * follow-on? (Law 14: lead of at least the threshold.)
 */
export const followOnInfo = (match) => {
  const list = sortedInnings(match);
  const first = list.find(i => i.inningsNumber === 1);
  const second = list.find(i => i.inningsNumber === 2);
  const threshold = followOnThreshold(match);
  if (!first || !second) {
    return { available: false, threshold, lead: 0 };
  }
  const lead = Number(first.totalRuns || 0) - Number(second.totalRuns || 0);
  return {
    available: lead >= threshold,
    threshold,
    lead,
    leadingTeam: first.battingTeam,
    trailingTeam: second.battingTeam
  };
};

/**
 * Batting/bowling team for a new Test innings.
 *  - 3rd: normally the side that batted 1st; with follow-on, the side that batted 2nd.
 *  - 4th: whichever side has batted only once.
 */
export const testTeamsForInnings = (match, inningsNumber, { followOn = false } = {}) => {
  const list = sortedInnings(match);
  const first = list.find(i => i.inningsNumber === 1);
  const second = list.find(i => i.inningsNumber === 2);
  const t1 = match.team1;
  const t2 = match.team2;
  const other = (team) => (idOf(team) === idOf(t1) ? t2 : t1);

  if (inningsNumber === 3 && first && second) {
    const batting = followOn ? second.battingTeam : first.battingTeam;
    return { battingTeam: batting, bowlingTeam: other(batting) };
  }
  if (inningsNumber === 4) {
    const totals = teamTotals(match);
    const once = [t1, t2].find(team => (totals.get(idOf(team))?.innings || 0) < 2);
    const batting = once || (first ? other(first.battingTeam) : t2);
    return { battingTeam: batting, bowlingTeam: other(batting) };
  }
  return null;
};

/** Target and state of the 4th-innings chase. */
export const testChaseState = (match, innings) => {
  if (!innings || innings.inningsNumber !== TEST_MAX_INNINGS) return null;
  const totals = teamTotals(match);
  const chasing = idOf(innings.battingTeam);
  const chasingRuns = totals.get(chasing)?.runs || 0;
  const opponentRuns = [...totals.entries()]
    .filter(([key]) => key !== chasing)
    .reduce((sum, [, row]) => sum + row.runs, 0);
  const runsBefore = chasingRuns - Number(innings.totalRuns || 0);
  const target = Math.max(1, opponentRuns - runsBefore + 1);
  return {
    target,
    requiredRuns: Math.max(0, target - Number(innings.totalRuns || 0))
  };
};

/** '250 & 180/4d' style summary of a team's innings. */
export const testScoreDisplay = (match, teamId) => {
  const parts = sortedInnings(match)
    .filter(inn => idOf(inn.battingTeam) === idOf(teamId))
    .map(inn => {
      const wkts = Number(inn.totalWickets || 0);
      const allOut = wkts >= 10;
      let text = `${inn.totalRuns || 0}${allOut ? '' : `/${wkts}`}`;
      if (inn.isDeclared) text += 'd';
      if (inn.isFollowOn) text += ' (f/o)';
      return text;
    });
  return parts.join(' & ');
};

const setResult = (match, { winner, margin, method, message }) => {
  match.result ??= {};
  match.result.winner = winner;
  match.result.margin = margin;
  match.result.method = method;
  match.result.message = message;
};

/**
 * Decide the Test result when it is settled.
 * - After the 3rd innings: the side that batted twice still trails →
 *   win by an innings.
 * - 4th innings: target reached → won by wickets; all out (or force) short
 *   of the target → won by runs, tie if level and all out, draw if the chase
 *   was stopped (time ran out) with wickets in hand.
 * Returns true when the match was completed.
 */
export const finalizeTestResult = (match, { force = false } = {}) => {
  const list = sortedInnings(match);
  const current = list.find(i => i.inningsNumber === match.currentInnings);
  if (!current) return false;
  const totals = teamTotals(match);

  if (current.inningsNumber === 3) {
    // Only called once the 3rd innings is closed.
    if (!current.isCompleted) return false;
    const battedTwice = idOf(current.battingTeam);
    const twiceRuns = totals.get(battedTwice)?.runs || 0;
    const [otherKey, otherRow] = [...totals.entries()].find(([key]) => key !== battedTwice) || [];
    if (!otherKey) return false;
    if (twiceRuns < otherRow.runs) {
      const margin = otherRow.runs - twiceRuns;
      const winner = idOf(match.team1) === otherKey ? match.team1 : match.team2;
      setResult(match, {
        winner,
        margin: `an innings and ${margin} runs`,
        method: 'by innings',
        message: `Won by an innings and ${margin} runs.`
      });
      return true;
    }
    return false;
  }

  if (current.inningsNumber !== TEST_MAX_INNINGS) return false;

  const chase = testChaseState(match, current);
  const wickets = Number(current.totalWickets || 0);
  const allOut = wickets >= 10 && current.continuation?.afterAllOut !== true;
  const reached = Number(current.totalRuns || 0) >= chase.target;
  match.result ??= {};
  match.result.target = chase.target;
  match.result.requiredRuns = chase.requiredRuns;

  if (!reached && !allOut && !force) return false;

  const chasingTeam = current.battingTeam;
  const defendingTeam = current.bowlingTeam;
  if (reached) {
    const left = Math.max(0, 10 - wickets);
    setResult(match, {
      winner: chasingTeam,
      margin: `${left} wickets`,
      method: 'by wickets',
      message: `Won by ${left} wickets.`
    });
  } else if (allOut) {
    const margin = chase.target - 1 - Number(current.totalRuns || 0);
    if (margin === 0) {
      setResult(match, { winner: undefined, margin: 'Tie', method: 'tie', message: 'Match tied.' });
    } else {
      setResult(match, {
        winner: defendingTeam,
        margin: `${margin} runs`,
        method: 'by runs',
        message: `Won by ${margin} runs.`
      });
    }
  } else {
    setResult(match, { winner: undefined, margin: 'Draw', method: 'draw', message: 'Match drawn.' });
  }
  return true;
};
