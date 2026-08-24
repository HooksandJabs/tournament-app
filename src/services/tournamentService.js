// src/services/tournamentService.js
import { 
  collection, doc, addDoc, updateDoc, deleteDoc, getDoc, getDocs,
  query, where, orderBy, limit, serverTimestamp, arrayUnion, arrayRemove
} from 'firebase/firestore';
import { db } from '../firebase/config';

const TOURNAMENTS_COLLECTION = 'tournaments';
const REGISTRATIONS_COLLECTION = 'registrations';

function sanitizeForFirestore(obj) {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeForFirestore);
  // Preserve Firestore FieldValue sentinels (serverTimestamp, arrayUnion, arrayRemove, etc.)
  // and other non-plain objects (Date, etc.) — only recurse into plain {} objects
  if (Object.getPrototypeOf(obj) !== Object.prototype) return obj;
  const cleaned = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) cleaned[key] = sanitizeForFirestore(val);
  }
  return cleaned;
}

function generateSeedOrder(size) {
  if (size <= 1) return [0];
  const half = size / 2;
  const top = generateSeedOrder(half);
  return top.reduce((acc, idx) => { acc.push(idx); acc.push(size - 1 - idx); return acc; }, []);
}

// ═══════════════════════════════════════════════════════════════════════
// DOUBLE ELIMINATION ROUTING
// ═══════════════════════════════════════════════════════════════════════
function getLbTargetForWrLoser(wrRound, wrMatchNumber) {
  if (wrRound === 1) {
    return {
      lbRoundIndex: 0,
      matchIndex: Math.floor((wrMatchNumber - 1) / 2),
      slot: (wrMatchNumber - 1) % 2 === 0 ? 'player1' : 'player2'
    };
  }
  return { lbRoundIndex: 2 * wrRound - 3, matchIndex: wrMatchNumber - 1, slot: 'player2' };
}

function getLbAdvancement(lbRoundIndex, matchNumber, totalLbRounds) {
  if (lbRoundIndex >= totalLbRounds - 1) return { grandFinal: true };
  const nextIndex = lbRoundIndex + 1;
  if (nextIndex % 2 === 1) return { nextRoundIndex: nextIndex, matchIndex: matchNumber - 1, slot: 'player1' };
  return {
    nextRoundIndex: nextIndex,
    matchIndex: Math.floor((matchNumber - 1) / 2),
    slot: (matchNumber - 1) % 2 === 0 ? 'player1' : 'player2'
  };
}

function getWinner(match) {
  if (!match?.winner) return null;
  if (match.player1?.userId === match.winner) return match.player1;
  if (match.player2?.userId === match.winner) return match.player2;
  return null;
}

// ═══════════════════════════════════════════════════════════════════════
// FEEDER RESOLUTION — determines if a LB match slot's source is finalized
//
// For each LB match slot, there's a specific source that fills it.
// If that source match is completed (even with no winner / BYE), the
// slot is "resolved" — a null there is a genuine BYE, not pending.
//
// LR1 (index 0):
//   player1 feeder: WR1 match at index (mi*2)
//   player2 feeder: WR1 match at index (mi*2+1)
//
// Mixing round (odd index, ri):
//   player1 feeder: LB round (ri-1), same match index (1:1)
//   player2 feeder: WR round ((ri+3)/2), same match index
//
// Consolidation round (even index > 0, ri):
//   player1 feeder: LB round (ri-1), match index (mi*2)
//   player2 feeder: LB round (ri-1), match index (mi*2+1)
// ═══════════════════════════════════════════════════════════════════════
function isSlotResolved(ri, mi, slot, lb, wb) {
  // If the slot already has a real player, it's resolved
  const match = lb.rounds[ri]?.matches[mi];
  if (!match) return true;
  if (match[slot]?.userId) return true;

  // Slot is null — check if the feeder is completed
  if (ri === 0) {
    // LR1: fed by WR1
    const wr1 = wb.rounds[0].matches;
    const feederIdx = slot === 'player1' ? mi * 2 : mi * 2 + 1;
    return wr1[feederIdx]?.status === 'completed';
  }

  if (ri % 2 === 1) {
    // Mixing round
    if (slot === 'player1') {
      // Fed by previous LB round, same match index
      const feeder = lb.rounds[ri - 1]?.matches[mi];
      return feeder?.status === 'completed';
    } else {
      // Fed by WR round
      const wrRound = (ri + 3) / 2;
      const wrRoundData = wb.rounds[wrRound - 1]; // 0-indexed
      const feeder = wrRoundData?.matches[mi];
      return feeder?.status === 'completed';
    }
  }

  // Consolidation round (even index > 0)
  const feederIdx = slot === 'player1' ? mi * 2 : mi * 2 + 1;
  const feeder = lb.rounds[ri - 1]?.matches[feederIdx];
  return feeder?.status === 'completed';
}


// ═══════════════════════════════════════════════════════════════════════
// LB SWEEP — iterative auto-complete + advance for ALL LB rounds
//
// Runs in a loop until no more changes. For each pending LB match:
//   1. Check if both slots are "resolved" (real player or confirmed BYE)
//   2. If one real + one BYE → auto-complete, advance winner
//   3. If both BYE → mark completed (no winner), advance nothing
// ═══════════════════════════════════════════════════════════════════════
function sweepLb(bracket) {
  const lb = bracket.losersBracket;
  const wb = bracket.winnersBracket;
  const lbRoundCount = lb.rounds.length;

  let changed = true;
  let safety = 0;
  while (changed && safety < 50) {
    changed = false;
    safety++;

    for (let ri = 0; ri < lb.rounds.length; ri++) {
      for (const match of lb.rounds[ri].matches) {
        if (match.status !== 'pending') continue;

        const mi = match.matchNumber - 1; // 0-indexed
        const s1Resolved = isSlotResolved(ri, mi, 'player1', lb, wb);
        const s2Resolved = isSlotResolved(ri, mi, 'player2', lb, wb);

        if (!s1Resolved || !s2Resolved) continue; // still waiting for feeders

        const p1Real = match.player1?.userId;
        const p2Real = match.player2?.userId;

        let autoWinner = null;

        if (p1Real && !p2Real) {
          match.winner = match.player1.userId;
          match.status = 'completed';
          autoWinner = match.player1;
          changed = true;
        } else if (!p1Real && p2Real) {
          match.winner = match.player2.userId;
          match.status = 'completed';
          autoWinner = match.player2;
          changed = true;
        } else if (!p1Real && !p2Real) {
          // Double BYE
          match.status = 'completed';
          changed = true;
        }
        // Both real → leave pending for referee

        // Advance the winner
        if (autoWinner) {
          const adv = getLbAdvancement(ri, match.matchNumber, lbRoundCount);
          if (adv.grandFinal) {
            if (!bracket.grandFinal.player2 || bracket.grandFinal.player2?.userId !== autoWinner.userId) {
              bracket.grandFinal.player2 = autoWinner;
            }
          } else {
            const nextMatch = lb.rounds[adv.nextRoundIndex]?.matches[adv.matchIndex];
            if (nextMatch && (!nextMatch[adv.slot] || nextMatch[adv.slot]?.userId !== autoWinner.userId)) {
              nextMatch[adv.slot] = autoWinner;
              changed = true;
            }
          }
        }
      }
    }
  }
}


// ═══════════════════════════════════════════════════════════════════════
// FREE-FOR-ALL (FFA) — progressive elimination format
// Each round everyone plays an FFA match (split into parallel "heats" when the
// field exceeds one lobby). The bottom ~40% are cut; the top ~60% advance.
// Repeats until <= finalSize remain, then one championship round crowns a winner.
// ═══════════════════════════════════════════════════════════════════════
const FREEFALL_DEFAULTS = { advanceRatio: 0.60, finalSize: 4, lobbyCap: 8 };

function planFreefallRounds(playerCount, options = {}) {
  const { advanceRatio, finalSize, lobbyCap } = { ...FREEFALL_DEFAULTS, ...(options || {}) };
  const rounds = [];
  let size = playerCount;
  let roundNumber = 1;
  while (size > finalSize) {
    let advance = Math.round(size * advanceRatio);
    if (advance < finalSize) advance = finalSize; // never undershoot the final
    if (advance >= size) advance = size - 1;       // always cut at least one
    rounds.push({ roundNumber, type: 'elimination', startingPlayers: size, advancing: advance, eliminated: size - advance, heats: buildFreefallHeats(size, advance, lobbyCap) });
    size = advance; roundNumber += 1;
  }
  rounds.push({ roundNumber, type: 'final', startingPlayers: size, advancing: 1, eliminated: Math.max(size - 1, 0), heats: buildFreefallHeats(size, 1, lobbyCap) });
  return rounds;
}

function buildFreefallHeats(players, totalAdvance, lobbyCap) {
  const heatCount = Math.max(1, Math.ceil(players / lobbyCap));
  const basePlayers = Math.floor(players / heatCount);
  const extraPlayers = players % heatCount;
  const baseAdvance = Math.floor(totalAdvance / heatCount);
  const extraAdvance = totalAdvance % heatCount;
  const heats = [];
  for (let h = 0; h < heatCount; h++) {
    const slots = basePlayers + (h < extraPlayers ? 1 : 0);
    let advancing = baseAdvance + (h < extraAdvance ? 1 : 0);
    if (advancing > slots) advancing = slots;
    heats.push({ heatNumber: h + 1, slots, advancing });
  }
  return heats;
}

// Snake distribution keeps strong seeds spread across heats: 1->A 2->B 3->C 4->C 5->B 6->A...
function snakeSeedIntoHeats(participants, heatCount) {
  const heats = Array.from({ length: heatCount }, () => []);
  let dir = 1, h = 0;
  for (const p of participants) {
    heats[h].push(p);
    if (dir === 1) { if (h === heatCount - 1) dir = -1; else h++; }
    else { if (h === 0) dir = 1; else h--; }
  }
  return heats;
}

// Rank a heat: highest score first; ties broken by kills, then fewest deaths.
function rankFreefallResults(results, tiebreakers = ['score', 'kills', 'deathsAsc']) {
  return [...results].sort((a, b) => {
    for (const key of tiebreakers) {
      const ascending = key.endsWith('Asc');
      const field = ascending ? key.slice(0, -3) : key;
      const av = a[field] ?? 0, bv = b[field] ?? 0;
      if (av !== bv) return ascending ? av - bv : bv - av;
    }
    return 0;
  });
}

export const tournamentService = {

  // ── CRUD ──
  async createTournament(tournamentData, userId) {
    try {
      const docRef = await addDoc(collection(db, TOURNAMENTS_COLLECTION), sanitizeForFirestore({
        ...tournamentData, createdBy: userId, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        status: 'upcoming', registeredUsers: [], waitlist: [], bracket: null, currentRound: 0
      }));
      return { id: docRef.id, success: true };
    } catch (e) { console.error('createTournament:', e); throw e; }
  },

  async getTournament(tournamentId) {
    try {
      const snap = await getDoc(doc(db, TOURNAMENTS_COLLECTION, tournamentId));
      if (snap.exists()) return { id: snap.id, ...snap.data() };
      throw new Error('Tournament not found');
    } catch (e) { console.error('getTournament:', e); throw e; }
  },

  async getPublicTournaments(limitCount = 50) {
    try {
      // Simple query without orderBy to avoid needing composite indexes
      const q = query(collection(db, TOURNAMENTS_COLLECTION), where('isPublic', '==', true), limit(limitCount));
      const snap = await getDocs(q);
      const r = []; snap.forEach(d => r.push({ id: d.id, ...d.data() }));
      // Sort client-side
      r.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || a.createdAt?.seconds * 1000 || 0;
        const bTime = b.createdAt?.toMillis?.() || b.createdAt?.seconds * 1000 || 0;
        return bTime - aTime;
      });
      return r;
    } catch (e) { console.error('getPublicTournaments:', e); throw e; }
  },

  async getUserTournaments(userId) {
    try {
      const q = query(collection(db, TOURNAMENTS_COLLECTION), where('createdBy', '==', userId));
      const snap = await getDocs(q);
      const r = []; snap.forEach(d => r.push({ id: d.id, ...d.data() }));
      r.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || a.createdAt?.seconds * 1000 || 0;
        const bTime = b.createdAt?.toMillis?.() || b.createdAt?.seconds * 1000 || 0;
        return bTime - aTime;
      });
      return r;
    } catch (e) { console.error('getUserTournaments:', e); throw e; }
  },

  async getUserRegistrations(userId) {
    try {
      const q = query(collection(db, TOURNAMENTS_COLLECTION), where('registeredUsers', 'array-contains', userId));
      const snap = await getDocs(q);
      const r = []; snap.forEach(d => r.push({ id: d.id, ...d.data() }));
      r.sort((a, b) => {
        const aDate = a.startDate ? new Date(a.startDate).getTime() : 0;
        const bDate = b.startDate ? new Date(b.startDate).getTime() : 0;
        return aDate - bDate;
      });
      return r;
    } catch (e) { console.error('getUserRegistrations:', e); throw e; }
  },

  async updateTournament(tournamentId, updates) {
    try {
      await updateDoc(doc(db, TOURNAMENTS_COLLECTION, tournamentId), sanitizeForFirestore({ ...updates, updatedAt: serverTimestamp() }));
      return { success: true };
    } catch (e) { console.error('updateTournament:', e); throw e; }
  },

  async deleteTournament(tournamentId) {
    try { await deleteDoc(doc(db, TOURNAMENTS_COLLECTION, tournamentId)); return { success: true }; }
    catch (e) { console.error('deleteTournament:', e); throw e; }
  },

  // Clone a tournament — copies settings, resets participants/bracket/status
  async cloneTournament(tournamentId, userId) {
    try {
      const original = await this.getTournament(tournamentId);
      
      const cloneData = {
        name: `${original.name} (Copy)`,
        game: original.game || '',
        format: original.format || 'single-elimination',
        description: original.description || '',
        rules: original.rules || '',
        prizePool: original.prizePool || '',
        streamLink: original.streamLink || '',
        maxParticipants: original.maxParticipants || 8,
        entryFee: original.entryFee || 0,
        isPublic: original.isPublic !== false,
        requiresApproval: original.requiresApproval || false,
        startDate: null,
        registrationDeadline: null,
        // Fresh state
        createdBy: userId,
        creatorName: original.creatorName || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        status: 'upcoming',
        participants: [],
        registeredUsers: [],
        waitlist: [],
        noShows: [],
        bracket: null,
        currentRound: 0
      };

      const docRef = await addDoc(collection(db, TOURNAMENTS_COLLECTION), sanitizeForFirestore(cloneData));
      return { id: docRef.id, success: true, name: cloneData.name };
    } catch (e) { console.error('cloneTournament:', e); throw e; }
  },

  // ── Registration (waitlist capped at 5, FCFS promotion) ──
  WAITLIST_MAX: 5,

  // Refresh all participant display names from their Firestore user profiles
  async refreshParticipantNames(tournamentId) {
    try {
      const t = await this.getTournament(tournamentId);
      if (!t.participants || t.participants.length === 0) return { success: true, updated: 0 };

      let updatedCount = 0;
      const updatedParticipants = await Promise.all(
        t.participants.map(async (p) => {
          if (!p.userId) return p;
          try {
            const userDoc = await getDoc(doc(db, 'users', p.userId));
            if (userDoc.exists()) {
              const profile = userDoc.data();
              const newName = profile.displayName || p.displayName;
              const newTwitch = profile.twitchUsername || p.twitchUsername || '';
              if (newName !== p.displayName || newTwitch !== (p.twitchUsername || '')) {
                updatedCount++;
                return { ...p, displayName: newName, twitchUsername: newTwitch };
              }
            }
          } catch (e) { /* skip failed lookups */ }
          return p;
        })
      );

      // Also refresh waitlist names
      const updatedWaitlist = await Promise.all(
        (t.waitlist || []).map(async (w) => {
          if (!w.userId) return w;
          try {
            const userDoc = await getDoc(doc(db, 'users', w.userId));
            if (userDoc.exists()) {
              const profile = userDoc.data();
              return { ...w, displayName: profile.displayName || w.displayName, twitchUsername: profile.twitchUsername || w.twitchUsername || '' };
            }
          } catch (e) { /* skip */ }
          return w;
        })
      );

      if (updatedCount > 0 || JSON.stringify(updatedWaitlist) !== JSON.stringify(t.waitlist || [])) {
        const ref = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
        await updateDoc(ref, { participants: updatedParticipants, waitlist: updatedWaitlist });
      }

      return { success: true, updated: updatedCount };
    } catch (e) { console.error('refreshParticipantNames:', e); throw e; }
  },

  // Get a user's current display name from Firestore
  async getUserDisplayName(userId) {
    try {
      const userDoc = await getDoc(doc(db, 'users', userId));
      if (userDoc.exists()) {
        return userDoc.data().displayName || null;
      }
      return null;
    } catch (e) { return null; }
  },

  async registerForTournament(tournamentId, userId, userInfo) {
    try {
      const ref = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      const t = await this.getTournament(tournamentId);

      // Already registered?
      if (t.registeredUsers?.includes(userId)) throw new Error('Already registered for this tournament');

      // Already on waitlist?
      if (t.waitlist?.some(w => w.userId === userId)) throw new Error('Already on the waitlist');

      // Look up user's Firestore profile for the latest displayName
      let enrichedInfo = { ...userInfo };
      try {
        const userDoc = await getDoc(doc(db, 'users', userId));
        if (userDoc.exists()) {
          const profile = userDoc.data();
          enrichedInfo.displayName = profile.displayName || userInfo.displayName || userInfo.email;
          enrichedInfo.twitchUsername = profile.twitchUsername || userInfo.twitchUsername || '';
        }
      } catch (e) { /* use what was passed */ }

      const participantEntry = { userId, ...enrichedInfo, registeredAt: new Date().toISOString() };
      const currentCount = t.registeredUsers?.length || 0;

      // Spots available → register directly
      if (currentCount < (t.maxParticipants || Infinity)) {
        await updateDoc(ref, sanitizeForFirestore({
          registeredUsers: arrayUnion(userId),
          participants: arrayUnion(participantEntry)
        }));
        await addDoc(collection(db, REGISTRATIONS_COLLECTION), sanitizeForFirestore({
          tournamentId, userId, userInfo, registeredAt: serverTimestamp(), status: 'confirmed'
        }));
        return { success: true, waitlisted: false };
      }

      // Full → try waitlist (max 5)
      const waitlistCount = t.waitlist?.length || 0;
      if (waitlistCount >= this.WAITLIST_MAX) {
        throw new Error(`Tournament is full and the waitlist (${this.WAITLIST_MAX} spots) is also full.`);
      }

      await updateDoc(ref, sanitizeForFirestore({
        waitlist: arrayUnion(participantEntry)
      }));
      return { success: true, waitlisted: true, waitlistPosition: waitlistCount + 1 };
    } catch (e) { console.error('registerForTournament:', e); throw e; }
  },

  async unregisterFromTournament(tournamentId, userId) {
    try {
      const ref = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      const t = await this.getTournament(tournamentId);

      // Remove from participants
      const updatedParticipants = t.participants?.filter(p => p.userId !== userId) || [];
      await updateDoc(ref, sanitizeForFirestore({
        registeredUsers: arrayRemove(userId),
        participants: updatedParticipants
      }));

      // Remove registration record
      const rq = query(collection(db, REGISTRATIONS_COLLECTION), where('tournamentId', '==', tournamentId), where('userId', '==', userId));
      (await getDocs(rq)).forEach(async d => await deleteDoc(d.ref));

      // Also remove from waitlist if they're there
      const updatedWaitlist = t.waitlist?.filter(w => w.userId !== userId) || [];
      if (updatedWaitlist.length !== (t.waitlist?.length || 0)) {
        await updateDoc(ref, sanitizeForFirestore({ waitlist: updatedWaitlist }));
      } else {
        // Was a registered player — promote next from waitlist
        await this.promoteFromWaitlist(tournamentId);
      }

      return { success: true };
    } catch (e) { console.error('unregisterFromTournament:', e); throw e; }
  },

  // Promote the first waitlisted person into a participant slot (FCFS)
  async promoteFromWaitlist(tournamentId) {
    try {
      const ref = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      const t = await this.getTournament(tournamentId);

      if (!t.waitlist || t.waitlist.length === 0) return { success: true, promoted: null };

      const next = t.waitlist[0];
      const remainingWaitlist = t.waitlist.slice(1);

      await updateDoc(ref, sanitizeForFirestore({
        registeredUsers: arrayUnion(next.userId),
        participants: arrayUnion({ ...next, registeredAt: new Date().toISOString(), promotedFromWaitlist: true }),
        waitlist: remainingWaitlist
      }));

      console.log(`[WAITLIST] Promoted ${next.displayName || next.userId} from waitlist`);
      return { success: true, promoted: next };
    } catch (e) { console.error('promoteFromWaitlist:', e); throw e; }
  },

  // Mark a participant as no-show, remove them, and promote from waitlist
  async markNoShow(tournamentId, userId) {
    try {
      const ref = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      const t = await this.getTournament(tournamentId);

      const noShowPlayer = t.participants?.find(p => p.userId === userId);
      if (!noShowPlayer) throw new Error('Participant not found');

      // Remove no-show from participants
      const updatedParticipants = t.participants.filter(p => p.userId !== userId);
      const noShows = t.noShows || [];
      noShows.push({ ...noShowPlayer, markedAt: new Date().toISOString() });

      await updateDoc(ref, sanitizeForFirestore({
        registeredUsers: arrayRemove(userId),
        participants: updatedParticipants,
        noShows
      }));

      // Promote next from waitlist
      const result = await this.promoteFromWaitlist(tournamentId);

      return { success: true, removedPlayer: noShowPlayer, promotedPlayer: result.promoted };
    } catch (e) { console.error('markNoShow:', e); throw e; }
  },

  async updateTournamentStatus(tournamentId, status) {
    try {
      await updateDoc(doc(db, TOURNAMENTS_COLLECTION, tournamentId), sanitizeForFirestore({ status, updatedAt: serverTimestamp() }));
      return { success: true };
    } catch (e) { console.error('updateTournamentStatus:', e); throw e; }
  },

  // ═══════════════════════════════════════════════════════════════
  // START / RESET
  // ═══════════════════════════════════════════════════════════════
  async startTournament(tournamentId) {
    try {
      // Refresh display names from user profiles before generating bracket
      await this.refreshParticipantNames(tournamentId).catch(() => {});
      const t = await this.getTournament(tournamentId);
      if (t.status !== 'upcoming') throw new Error('Tournament already started or ended');
      if (!t.participants || t.participants.length < 2) throw new Error('Need at least 2 participants');
      const shuffled = [...t.participants].sort(() => Math.random() - 0.5);
      const bracket = this.generateBracket(shuffled, t.format, t.freefallConfig);
      await this.updateTournament(tournamentId, sanitizeForFirestore({ status: 'in_progress', bracket, currentRound: 1, startedAt: serverTimestamp() }));
      return { success: true, bracket };
    } catch (e) { console.error('startTournament:', e); throw e; }
  },

  async resetBracket(tournamentId, reshuffle = true, newFormat = null) {
    try {
      // Refresh display names from user profiles before regenerating bracket
      await this.refreshParticipantNames(tournamentId).catch(() => {});
      const t = await this.getTournament(tournamentId);
      if (!t.participants || t.participants.length < 2) throw new Error('Need at least 2 participants');
      const format = newFormat || t.format;
      let p = [...t.participants];
      if (reshuffle) p.sort(() => Math.random() - 0.5);
      const bracket = this.generateBracket(p, format, t.freefallConfig);
      const updates = { bracket, currentRound: 1, status: 'in_progress' };
      if (newFormat && newFormat !== t.format) updates.format = newFormat;
      await this.updateTournament(tournamentId, sanitizeForFirestore(updates));
      return { success: true, bracket };
    } catch (e) { console.error('resetBracket:', e); throw e; }
  },

  // ═══════════════════════════════════════════════════════════════
  // BRACKET GENERATORS
  // ═══════════════════════════════════════════════════════════════
  generateBracket(participants, format, options = {}) {
    switch (format) {
      case 'single-elimination': return this.generateSingleEliminationBracket(participants);
      case 'double-elimination': return this.generateDoubleEliminationBracket(participants);
      case 'round-robin':        return this.generateRoundRobinBracket(participants);
      case 'swiss':              return this.generateSwissBracket(participants);
      case 'freefall':           return this.generateFreefallBracket(participants, options);
      default:                   return this.generateSingleEliminationBracket(participants);
    }
  },

  // ═══════════════════════════════════════════════════════════════
  // FREE-FOR-ALL GENERATOR
  // ═══════════════════════════════════════════════════════════════
  generateFreefallBracket(participants, options = {}) {
    const opts = { ...FREEFALL_DEFAULTS, ...(options || {}) };
    const plan = planFreefallRounds(participants.length, opts);
    const seededHeats = snakeSeedIntoHeats(participants, plan[0].heats.length);

    const rounds = plan.map((r, idx) => ({
      roundNumber: r.roundNumber,
      roundName: r.type === 'final' ? 'Championship' : `Round ${r.roundNumber}`,
      type: r.type,
      advanceCount: r.advancing,
      eliminateCount: r.eliminated,
      status: idx === 0 ? 'ready' : 'pending',
      heats: r.heats.map((h, hi) => ({
        heatNumber: h.heatNumber,
        advancing: h.advancing,
        // Round 1 is seeded now; later rounds fill as previous rounds resolve.
        players: idx === 0 ? (seededHeats[hi] || []) : [],
        results: [], // [{ ...player, score, placement, advanced }]
        status: 'pending'
      }))
    }));

    return { format: 'freefall', config: { ...opts }, rounds, champion: null };
  },

  // ═══════════════════════════════════════════════════════════════
  // FREE-FOR-ALL — submit one heat's results; advance when the round is done.
  // scores: { [userId]: number }   (optional kills/deaths maps for tiebreaks)
  // ═══════════════════════════════════════════════════════════════
  async submitHeatResults(tournamentId, roundNumber, heatNumber, scores, extra = {}) {
    try {
      const tournament = await this.getTournament(tournamentId);
      const bracket = JSON.parse(JSON.stringify(tournament.bracket));
      if (bracket.format !== 'freefall') throw new Error('Not a Free-For-All bracket');

      const roundIdx = bracket.rounds.findIndex(r => r.roundNumber === roundNumber);
      const round = bracket.rounds[roundIdx];
      if (!round) throw new Error(`Round ${roundNumber} not found`);
      const heat = round.heats.find(h => h.heatNumber === heatNumber);
      if (!heat) throw new Error(`Heat ${heatNumber} not found`);
      if (!heat.players || heat.players.length === 0) throw new Error('Heat has no players yet');

      // Build + rank results from the entered scores.
      const results = heat.players.map(p => ({
        ...p,
        score: Number(scores?.[p.userId]) || 0,
        kills: Number(extra?.kills?.[p.userId]) || 0,
        deaths: Number(extra?.deaths?.[p.userId]) || 0
      }));
      const ranked = rankFreefallResults(results);
      ranked.forEach((r, i) => { r.placement = i + 1; r.advanced = i < heat.advancing; });
      heat.results = ranked;
      heat.status = 'completed';

      // If every heat in the round is done, advance the survivors.
      const roundDone = round.heats.every(h => h.status === 'completed');
      if (roundDone) {
        const advancers = [];
        round.heats.forEach(h => h.results.forEach(r => {
          if (r.advanced) { const { score, placement, advanced, kills, deaths, ...player } = r; advancers.push(player); }
        }));

        const next = bracket.rounds[roundIdx + 1];
        if (round.type === 'final' || !next) {
          bracket.champion = advancers[0]?.userId || ranked[0]?.userId || null;
        } else {
          const seeded = snakeSeedIntoHeats(advancers, next.heats.length);
          next.heats.forEach((h, i) => { h.players = seeded[i] || []; });
          next.status = 'ready';
        }
      }

      const updates = { bracket };
      if (roundDone && bracket.rounds[roundIdx + 1]) updates.currentRound = roundNumber + 1;
      await this.updateTournament(tournamentId, sanitizeForFirestore(updates));
      return { success: true, roundComplete: roundDone, champion: bracket.champion };
    } catch (e) { console.error('submitHeatResults:', e); throw e; }
  },

  generateSingleEliminationBracket(participants) {
    const numRounds = Math.ceil(Math.log2(participants.length));
    const totalSlots = Math.pow(2, numRounds);
    const seedOrder = generateSeedOrder(totalSlots);
    const bracket = { format: 'single-elimination', rounds: [], champion: null };

    const r1 = { roundNumber: 1, matches: [] };
    for (let i = 0; i < totalSlots / 2; i++) {
      const p1 = participants[seedOrder[i * 2]] || null;
      const p2 = participants[seedOrder[i * 2 + 1]] || null;
      const m = { matchNumber: i + 1, player1: p1, player2: p2, winner: null, score: null, status: 'pending' };
      if (p1 && !p2) { m.winner = p1.userId; m.status = 'completed'; }
      else if (!p1 && p2) { m.winner = p2.userId; m.status = 'completed'; }
      r1.matches.push(m);
    }
    bracket.rounds.push(r1);

    for (let r = 2; r <= numRounds; r++) {
      const mc = Math.pow(2, numRounds - r);
      const round = { roundNumber: r, matches: [] };
      for (let m = 0; m < mc; m++) round.matches.push({ matchNumber: m + 1, player1: null, player2: null, winner: null, score: null, status: 'pending' });
      bracket.rounds.push(round);
    }

    // Cascade WB BYE winners
    let changed = true;
    while (changed) {
      changed = false;
      for (let ri = 0; ri < bracket.rounds.length - 1; ri++) {
        for (const match of bracket.rounds[ri].matches) {
          if (match.status !== 'completed' || !match.winner) continue;
          const nmi = Math.floor((match.matchNumber - 1) / 2);
          const nm = bracket.rounds[ri + 1].matches[nmi];
          if (!nm) continue;
          const winner = getWinner(match);
          const slot = (match.matchNumber - 1) % 2 === 0 ? 'player1' : 'player2';
          if (winner && (!nm[slot] || nm[slot]?.userId !== winner.userId)) { nm[slot] = winner; changed = true; }
          // Auto-advance if both feeders done and one side is BYE
          const f1 = bracket.rounds[ri].matches[nmi * 2];
          const f2 = bracket.rounds[ri].matches[nmi * 2 + 1];
          if (f1?.status === 'completed' && f2?.status === 'completed' && nm.status === 'pending') {
            if (nm.player1?.userId && !nm.player2?.userId) { nm.winner = nm.player1.userId; nm.status = 'completed'; changed = true; }
            else if (!nm.player1?.userId && nm.player2?.userId) { nm.winner = nm.player2.userId; nm.status = 'completed'; changed = true; }
          }
        }
      }
    }
    return bracket;
  },

  // ═══════════════════════════════════════════════════════════════
  // DOUBLE ELIMINATION
  // ═══════════════════════════════════════════════════════════════
  generateDoubleEliminationBracket(participants) {
    const wb = this.generateSingleEliminationBracket(participants);
    delete wb.champion; delete wb.format;
    const wbRounds = wb.rounds.length;
    const lbRoundCount = Math.max(2 * (wbRounds - 1), 1);
    const lb = { rounds: [] };
    const wr1MatchCount = wb.rounds[0].matches.length;

    for (let li = 0; li < lbRoundCount; li++) {
      let mc;
      if (li === 0) mc = Math.ceil(wr1MatchCount / 2);
      else if (li % 2 === 1) mc = lb.rounds[li - 1].matches.length;
      else mc = Math.ceil(lb.rounds[li - 1].matches.length / 2);
      mc = Math.max(mc, 1);
      const round = { roundNumber: li + 1, matches: [] };
      for (let m = 0; m < mc; m++) round.matches.push({ matchNumber: m + 1, player1: null, player2: null, winner: null, score: null, status: 'pending' });
      lb.rounds.push(round);
    }

    // Place WR1 losers into LR1
    for (const wrMatch of wb.rounds[0].matches) {
      if (wrMatch.status === 'completed' && wrMatch.winner) {
        const loser = wrMatch.player1?.userId === wrMatch.winner ? wrMatch.player2 : wrMatch.player1;
        const target = getLbTargetForWrLoser(1, wrMatch.matchNumber);
        const lrMatch = lb.rounds[target.lbRoundIndex]?.matches[target.matchIndex];
        if (lrMatch) lrMatch[target.slot] = loser;
      }
    }

    const bracket = {
      format: 'double-elimination',
      winnersBracket: { rounds: wb.rounds },
      losersBracket: lb,
      grandFinal: { matchNumber: 1, player1: null, player2: null, winner: null, score: null, status: 'pending' },
      grandFinalReset: null,
      champion: null
    };

    // Run the sweep — this handles LR1 auto-completes AND cascades through LR2+
    sweepLb(bracket);

    return bracket;
  },

  // ═══════════════════════════════════════════════════════════════
  // UPDATE MATCH RESULT
  // ═══════════════════════════════════════════════════════════════
  async updateMatchResult(tournamentId, roundNumber, matchNumber, winnerId, score, bracketType = 'winners') {
    try {
      const tournament = await this.getTournament(tournamentId);
      const bracket = JSON.parse(JSON.stringify(tournament.bracket));

      if (bracket.format === 'round-robin') return this._updateRoundRobinResult(tournamentId, bracket, matchNumber, winnerId, score);
      if (bracket.format === 'double-elimination') return this._updateDoubleElimResult(tournamentId, bracket, roundNumber, matchNumber, winnerId, score, bracketType);

      // Single elimination
      const round = bracket.rounds.find(r => r.roundNumber === roundNumber);
      if (!round) throw new Error(`Round ${roundNumber} not found`);
      const match = round.matches.find(m => m.matchNumber === matchNumber);
      if (!match) throw new Error(`Match ${matchNumber} not found`);
      match.winner = winnerId; match.score = score; match.status = 'completed';
      if (roundNumber < bracket.rounds.length) {
        const nr = bracket.rounds.find(r => r.roundNumber === roundNumber + 1);
        const nmi = Math.floor((matchNumber - 1) / 2);
        const winner = getWinner(match);
        if (winner) nr.matches[nmi][(matchNumber - 1) % 2 === 0 ? 'player1' : 'player2'] = winner;
      } else { bracket.champion = winnerId; }
      await this.updateTournament(tournamentId, sanitizeForFirestore({ bracket }));
      return { success: true };
    } catch (e) { console.error('updateMatchResult:', e); throw e; }
  },

  // ═══════════════════════════════════════════════════════════════
  // DOUBLE ELIMINATION UPDATE
  // ═══════════════════════════════════════════════════════════════
  async _updateDoubleElimResult(tournamentId, bracket, roundNumber, matchNumber, winnerId, score, bracketType) {
    const wb = bracket.winnersBracket;
    const lb = bracket.losersBracket;
    const lbRoundCount = lb.rounds.length;

    if (bracketType === 'winners') {
      const round = wb.rounds.find(r => r.roundNumber === roundNumber);
      if (!round) throw new Error(`Winners round ${roundNumber} not found`);
      const match = round.matches.find(m => m.matchNumber === matchNumber);
      if (!match) throw new Error(`Match ${matchNumber} not found in WR${roundNumber}`);

      match.winner = winnerId; match.score = score; match.status = 'completed';
      const winner = getWinner(match);
      const loser = match.player1?.userId === winnerId ? match.player2 : match.player1;

      // Advance winner in WB
      if (roundNumber < wb.rounds.length) {
        const nr = wb.rounds.find(r => r.roundNumber === roundNumber + 1);
        const nmi = Math.floor((matchNumber - 1) / 2);
        if (nr?.matches[nmi]) nr.matches[nmi][(matchNumber - 1) % 2 === 0 ? 'player1' : 'player2'] = winner;
      } else {
        bracket.grandFinal.player1 = winner;
      }

      // Drop loser to LB
      if (loser?.userId) {
        const target = getLbTargetForWrLoser(roundNumber, matchNumber);
        const targetMatch = lb.rounds[target.lbRoundIndex]?.matches[target.matchIndex];
        if (targetMatch) targetMatch[target.slot] = loser;
      }

      // Run full LB sweep — handles ALL auto-completes and cascades
      sweepLb(bracket);
    }

    else if (bracketType === 'losers') {
      const ri = roundNumber - 1;
      if (ri >= lb.rounds.length) throw new Error(`Losers round ${roundNumber} not found`);
      const round = lb.rounds[ri];
      const match = round.matches.find(m => m.matchNumber === matchNumber);
      if (!match) throw new Error(`Match ${matchNumber} not found in LR${roundNumber}`);

      match.winner = winnerId; match.score = score; match.status = 'completed';
      const winner = getWinner(match);

      // Advance winner
      const adv = getLbAdvancement(ri, matchNumber, lbRoundCount);
      if (adv.grandFinal) {
        bracket.grandFinal.player2 = winner;
      } else {
        const nm = lb.rounds[adv.nextRoundIndex]?.matches[adv.matchIndex];
        if (nm) nm[adv.slot] = winner;
      }

      // Run full LB sweep
      sweepLb(bracket);
    }

    // ── GRAND FINALS ──
    else if (bracketType === 'grandFinal') {
      bracket.grandFinal.winner = winnerId;
      bracket.grandFinal.score = score;
      bracket.grandFinal.status = 'completed';

      if (winnerId === bracket.grandFinal.player1?.userId) {
        // WB champion wins → tournament over
        bracket.champion = winnerId;
      } else {
        // LB champion wins → BRACKET RESET
        bracket.grandFinalReset = {
          matchNumber: 1,
          player1: bracket.grandFinal.player1,
          player2: bracket.grandFinal.player2,
          winner: null, score: null, status: 'pending'
        };
      }
    }

    // ── GRAND FINALS RESET ──
    else if (bracketType === 'grandFinalReset') {
      if (!bracket.grandFinalReset) throw new Error('No Grand Finals Reset match exists');
      bracket.grandFinalReset.winner = winnerId;
      bracket.grandFinalReset.score = score;
      bracket.grandFinalReset.status = 'completed';
      bracket.champion = winnerId;
    }

    await this.updateTournament(tournamentId, sanitizeForFirestore({ bracket }));
    return { success: true };
  },

  // ── Other formats ──
  generateRoundRobinBracket(participants) {
    const matches = []; let n = 1;
    for (let i = 0; i < participants.length; i++)
      for (let j = i + 1; j < participants.length; j++)
        matches.push({ matchNumber: n++, player1: participants[i], player2: participants[j], winner: null, score: null, status: 'pending' });
    return { format: 'round-robin', matches, standings: participants.map(p => ({ participant: p, wins: 0, losses: 0, draws: 0, points: 0 })) };
  },

  generateSwissBracket(participants) {
    return { format: 'swiss', rounds: [], standings: participants.map(p => ({ participant: p, wins: 0, losses: 0, buchholz: 0, points: 0 })) };
  },

  async _updateRoundRobinResult(tournamentId, bracket, matchNumber, winnerId, score) {
    const match = bracket.matches.find(m => m.matchNumber === matchNumber);
    if (!match) throw new Error(`RR match ${matchNumber} not found`);
    match.winner = winnerId; match.score = score; match.status = 'completed';
    if (bracket.standings) {
      const ws = bracket.standings.find(s => s.participant?.userId === winnerId);
      const lid = match.player1?.userId === winnerId ? match.player2?.userId : match.player1?.userId;
      const ls = bracket.standings.find(s => s.participant?.userId === lid);
      if (ws) { ws.wins = (ws.wins || 0) + 1; ws.points = (ws.points || 0) + 3; }
      if (ls) { ls.losses = (ls.losses || 0) + 1; }
    }
    await this.updateTournament(tournamentId, sanitizeForFirestore({ bracket }));
    return { success: true };
  }
};

export default tournamentService;
