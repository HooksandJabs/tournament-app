// src/services/tournamentService.js
import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDoc, 
  getDocs,
  query, 
  where, 
  orderBy, 
  limit,
  serverTimestamp,
  arrayUnion,
  arrayRemove,
  runTransaction,
  Timestamp
} from 'firebase/firestore';
import { db } from '../firebase/config';

const TOURNAMENTS_COLLECTION = 'tournaments';
const REGISTRATIONS_COLLECTION = 'registrations';

// Tournament CRUD operations
export const tournamentService = {
  // Create a new tournament
  async createTournament(tournamentData, userId, userDisplayName) {
    try {
      const docRef = await addDoc(collection(db, TOURNAMENTS_COLLECTION), {
        ...tournamentData,
        createdBy: userId,
        creatorName: userDisplayName || 'Unknown',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        status: 'upcoming',
        registeredUsers: [],
        participants: [],
        waitlist: [],
        bracket: null,
        currentRound: 0
      });
      return { id: docRef.id, success: true };
    } catch (error) {
      console.error('Error creating tournament:', error);
      throw error;
    }
  },

  // Get a single tournament
  async getTournament(tournamentId) {
    try {
      const docRef = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() };
      } else {
        throw new Error('Tournament not found');
      }
    } catch (error) {
      console.error('Error fetching tournament:', error);
      throw error;
    }
  },

  // Get all tournaments with optional filters
  async getAllTournaments(limitCount = 50) {
    try {
      const q = query(
        collection(db, TOURNAMENTS_COLLECTION),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      );
      
      const querySnapshot = await getDocs(q);
      const tournaments = [];
      
      querySnapshot.forEach((doc) => {
        tournaments.push({ id: doc.id, ...doc.data() });
      });
      
      return tournaments;
    } catch (error) {
      console.error('Error fetching all tournaments:', error);
      throw error;
    }
  },

  // Get all public tournaments
  async getPublicTournaments(limitCount = 20) {
    try {
      // First try with isPublic filter
      let q = query(
        collection(db, TOURNAMENTS_COLLECTION),
        where('isPublic', '==', true),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      );
      
      let querySnapshot = await getDocs(q);
      let tournaments = [];
      
      querySnapshot.forEach((doc) => {
        tournaments.push({ id: doc.id, ...doc.data() });
      });
      
      // If no public tournaments found, try getting all (fallback for data without isPublic field)
      if (tournaments.length === 0) {
        q = query(
          collection(db, TOURNAMENTS_COLLECTION),
          orderBy('createdAt', 'desc'),
          limit(limitCount)
        );
        querySnapshot = await getDocs(q);
        querySnapshot.forEach((doc) => {
          tournaments.push({ id: doc.id, ...doc.data() });
        });
      }
      
      return tournaments;
    } catch (error) {
      console.error('Error fetching public tournaments:', error);
      // Fallback: try without ordering if index doesn't exist
      try {
        const q = query(
          collection(db, TOURNAMENTS_COLLECTION),
          limit(limitCount)
        );
        const querySnapshot = await getDocs(q);
        const tournaments = [];
        querySnapshot.forEach((doc) => {
          tournaments.push({ id: doc.id, ...doc.data() });
        });
        return tournaments;
      } catch (fallbackError) {
        console.error('Fallback query also failed:', fallbackError);
        throw error;
      }
    }
  },

  // Get active tournaments (upcoming, registration_open, in_progress)
  async getActiveTournaments(limitCount = 50) {
    try {
      const q = query(
        collection(db, TOURNAMENTS_COLLECTION),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      );
      
      const querySnapshot = await getDocs(q);
      const tournaments = [];
      const now = new Date();
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const startDate = data.startDate ? new Date(data.startDate) : null;
        const endDate = data.endDate ? new Date(data.endDate) : null;
        
        // Include if status is active OR if start date is in the future
        const isActiveStatus = ['upcoming', 'registration_open', 'in_progress'].includes(data.status);
        const isUpcoming = startDate && startDate > now;
        const isOngoing = startDate && endDate && startDate <= now && endDate >= now;
        
        if (isActiveStatus || isUpcoming || isOngoing || data.status === undefined) {
          tournaments.push({ id: doc.id, ...data });
        }
      });
      
      return tournaments;
    } catch (error) {
      console.error('Error fetching active tournaments:', error);
      throw error;
    }
  },

  // Get historical/completed tournaments
  async getHistoricalTournaments(limitCount = 50) {
    try {
      const q = query(
        collection(db, TOURNAMENTS_COLLECTION),
        orderBy('createdAt', 'desc'),
        limit(limitCount)
      );
      
      const querySnapshot = await getDocs(q);
      const tournaments = [];
      const now = new Date();
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const endDate = data.endDate ? new Date(data.endDate) : null;
        
        // Include if status is completed/cancelled OR if end date is in the past
        const isCompletedStatus = ['completed', 'cancelled'].includes(data.status);
        const isPast = endDate && endDate < now;
        
        if (isCompletedStatus || isPast) {
          tournaments.push({ id: doc.id, ...data });
        }
      });
      
      return tournaments;
    } catch (error) {
      console.error('Error fetching historical tournaments:', error);
      throw error;
    }
  },

  // Get tournaments created by a specific user
  async getUserTournaments(userId) {
    try {
      const q = query(
        collection(db, TOURNAMENTS_COLLECTION),
        where('createdBy', '==', userId),
        orderBy('createdAt', 'desc')
      );
      
      const querySnapshot = await getDocs(q);
      const tournaments = [];
      
      querySnapshot.forEach((doc) => {
        tournaments.push({ id: doc.id, ...doc.data() });
      });
      
      return tournaments;
    } catch (error) {
      console.error('Error fetching user tournaments:', error);
      // Fallback without ordering
      try {
        const q = query(
          collection(db, TOURNAMENTS_COLLECTION),
          where('createdBy', '==', userId)
        );
        const querySnapshot = await getDocs(q);
        const tournaments = [];
        querySnapshot.forEach((doc) => {
          tournaments.push({ id: doc.id, ...doc.data() });
        });
        return tournaments.sort((a, b) => {
          const dateA = a.createdAt?.toDate?.() || new Date(0);
          const dateB = b.createdAt?.toDate?.() || new Date(0);
          return dateB - dateA;
        });
      } catch (fallbackError) {
        throw error;
      }
    }
  },

  // Get tournaments a user is registered for
  async getUserRegistrations(userId) {
    try {
      const q = query(
        collection(db, TOURNAMENTS_COLLECTION),
        where('registeredUsers', 'array-contains', userId)
      );
      
      const querySnapshot = await getDocs(q);
      const tournaments = [];
      
      querySnapshot.forEach((doc) => {
        tournaments.push({ id: doc.id, ...doc.data() });
      });
      
      // Sort by start date
      return tournaments.sort((a, b) => {
        const dateA = new Date(a.startDate || 0);
        const dateB = new Date(b.startDate || 0);
        return dateA - dateB;
      });
    } catch (error) {
      console.error('Error fetching user registrations:', error);
      throw error;
    }
  },

  // Update tournament
  async updateTournament(tournamentId, updates) {
    try {
      const docRef = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      await updateDoc(docRef, {
        ...updates,
        updatedAt: serverTimestamp()
      });
      return { success: true };
    } catch (error) {
      console.error('Error updating tournament:', error);
      throw error;
    }
  },

  // Delete tournament
  async deleteTournament(tournamentId) {
    try {
      await deleteDoc(doc(db, TOURNAMENTS_COLLECTION, tournamentId));
      return { success: true };
    } catch (error) {
      console.error('Error deleting tournament:', error);
      throw error;
    }
  },

  // Register user for tournament - Using transaction for data consistency
  async registerForTournament(tournamentId, userId, userInfo) {
    try {
      const tournamentRef = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      
      // Use a transaction to ensure data consistency
      const result = await runTransaction(db, async (transaction) => {
        const tournamentDoc = await transaction.get(tournamentRef);
        
        if (!tournamentDoc.exists()) {
          throw new Error('Tournament not found');
        }
        
        const tournament = tournamentDoc.data();
        
        // Check if already registered
        if (tournament.registeredUsers && tournament.registeredUsers.includes(userId)) {
          throw new Error('You are already registered for this tournament');
        }
        
        // Check if on waitlist
        const isOnWaitlist = tournament.waitlist?.some(w => w.userId === userId);
        if (isOnWaitlist) {
          throw new Error('You are already on the waitlist for this tournament');
        }
        
        // Check registration deadline
        if (tournament.registrationDeadline) {
          const deadline = new Date(tournament.registrationDeadline);
          if (new Date() > deadline) {
            throw new Error('Registration deadline has passed');
          }
        }
        
        // Check if tournament is full
        const currentParticipants = tournament.registeredUsers?.length || 0;
        const maxParticipants = tournament.maxParticipants || 999;
        
        const participantInfo = {
          userId,
          displayName: userInfo.displayName || 'Anonymous',
          email: userInfo.email || '',
          photoURL: userInfo.photoURL || '',
          twitchUsername: userInfo.twitchUsername || '',
          // Registration form data (preliminary questions)
          availableDate: userInfo.availableDate || '',
          availableTime: userInfo.availableTime || '',
          console: userInfo.console || '',
          registeredAt: new Date().toISOString()
        };
        
        if (currentParticipants >= maxParticipants) {
          // Add to waitlist
          transaction.update(tournamentRef, {
            waitlist: arrayUnion(participantInfo),
            updatedAt: serverTimestamp()
          });
          return { success: true, waitlisted: true };
        }
        
        // Add to registered users and participants
        transaction.update(tournamentRef, {
          registeredUsers: arrayUnion(userId),
          participants: arrayUnion(participantInfo),
          updatedAt: serverTimestamp()
        });
        
        return { success: true, waitlisted: false };
      });
      
      // Create registration record (outside transaction for performance)
      try {
        await addDoc(collection(db, REGISTRATIONS_COLLECTION), {
          tournamentId,
          userId: userId,
          userInfo: {
            displayName: userInfo.displayName || 'Anonymous',
            email: userInfo.email || '',
            photoURL: userInfo.photoURL || '',
            twitchUsername: userInfo.twitchUsername || '',
            availableDate: userInfo.availableDate || '',
            availableTime: userInfo.availableTime || '',
            console: userInfo.console || ''
          },
          registeredAt: serverTimestamp(),
          status: result.waitlisted ? 'waitlisted' : 'confirmed'
        });
      } catch (regError) {
        console.warn('Could not create registration record:', regError);
        // Don't throw - the main registration succeeded
      }
      
      return result;
    } catch (error) {
      console.error('Error registering for tournament:', error);
      throw error;
    }
  },

  // Unregister user from tournament
  async unregisterFromTournament(tournamentId, userId) {
    try {
      const tournamentRef = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      
      const result = await runTransaction(db, async (transaction) => {
        const tournamentDoc = await transaction.get(tournamentRef);
        
        if (!tournamentDoc.exists()) {
          throw new Error('Tournament not found');
        }
        
        const tournament = tournamentDoc.data();
        
        // Check if user is registered
        const isRegistered = tournament.registeredUsers?.includes(userId);
        const isOnWaitlist = tournament.waitlist?.some(w => w.userId === userId);
        
        if (!isRegistered && !isOnWaitlist) {
          throw new Error('You are not registered for this tournament');
        }
        
        // Check if tournament has started
        if (tournament.status === 'in_progress' || tournament.status === 'completed') {
          throw new Error('Cannot unregister from a tournament that has already started');
        }
        
        // Remove from participants array
        const updatedParticipants = (tournament.participants || []).filter(
          p => p.userId !== userId
        );
        
        // Remove from waitlist if applicable
        const updatedWaitlist = (tournament.waitlist || []).filter(
          w => w.userId !== userId
        );
        
        const updates = {
          registeredUsers: arrayRemove(userId),
          participants: updatedParticipants,
          waitlist: updatedWaitlist,
          updatedAt: serverTimestamp()
        };
        
        // If there's someone on the waitlist and we're removing a registered user, promote them
        if (isRegistered && tournament.waitlist && tournament.waitlist.length > 0) {
          const nextUser = tournament.waitlist[0];
          const newWaitlist = tournament.waitlist.slice(1);
          
          updates.registeredUsers = arrayUnion(nextUser.userId);
          updates.participants = [...updatedParticipants, {
            ...nextUser,
            registeredAt: new Date().toISOString(),
            promotedFromWaitlist: true
          }];
          updates.waitlist = newWaitlist;
        }
        
        transaction.update(tournamentRef, updates);
        
        return { success: true };
      });
      
      // Update/delete registration record
      try {
        const q = query(
          collection(db, REGISTRATIONS_COLLECTION),
          where('tournamentId', '==', tournamentId),
          where('userId', '==', userId)
        );
        
        const querySnapshot = await getDocs(q);
        const deletePromises = [];
        querySnapshot.forEach((docSnapshot) => {
          deletePromises.push(deleteDoc(docSnapshot.ref));
        });
        await Promise.all(deletePromises);
      } catch (regError) {
        console.warn('Could not delete registration record:', regError);
      }
      
      return result;
    } catch (error) {
      console.error('Error unregistering from tournament:', error);
      throw error;
    }
  },

  // Update tournament status
  async updateTournamentStatus(tournamentId, status) {
    try {
      const docRef = doc(db, TOURNAMENTS_COLLECTION, tournamentId);
      await updateDoc(docRef, {
        status,
        updatedAt: serverTimestamp()
      });
      return { success: true };
    } catch (error) {
      console.error('Error updating tournament status:', error);
      throw error;
    }
  },

  // Start tournament and generate initial bracket
  async startTournament(tournamentId) {
    try {
      const tournament = await this.getTournament(tournamentId);
      
      if (tournament.status !== 'upcoming' && tournament.status !== 'registration_open') {
        throw new Error('Tournament has already started or ended');
      }
      
      if (!tournament.participants || tournament.participants.length < 2) {
        throw new Error('Not enough participants to start tournament (minimum 2 required)');
      }
      
      // Shuffle participants for random seeding
      const shuffledParticipants = [...tournament.participants]
        .sort(() => Math.random() - 0.5);
      
      // Generate initial bracket based on format
      const bracket = this.generateBracket(
        shuffledParticipants, 
        tournament.format || 'single-elimination'
      );
      
      // Update tournament with bracket and status
      await this.updateTournament(tournamentId, {
        status: 'in_progress',
        bracket,
        currentRound: 1,
        startedAt: serverTimestamp()
      });
      
      return { success: true, bracket };
    } catch (error) {
      console.error('Error starting tournament:', error);
      throw error;
    }
  },

  // Generate bracket based on tournament format
  generateBracket(participants, format) {
    switch (format) {
      case 'single-elimination':
        return this.generateSingleEliminationBracket(participants);
      case 'double-elimination':
        return this.generateDoubleEliminationBracket(participants);
      case 'round-robin':
        return this.generateRoundRobinBracket(participants);
      case 'swiss':
        return this.generateSwissBracket(participants);
      default:
        return this.generateSingleEliminationBracket(participants);
    }
  },

  // Generate single elimination bracket
  generateSingleEliminationBracket(participants) {
    const rounds = Math.ceil(Math.log2(participants.length));
    const totalSlots = Math.pow(2, rounds);
    const bracket = {
      format: 'single-elimination',
      rounds: [],
      champion: null,
      totalRounds: rounds
    };
    
    // Create first round with byes if necessary
    const firstRound = {
      roundNumber: 1,
      roundName: this.getRoundName(1, rounds),
      matches: []
    };
    
    for (let i = 0; i < totalSlots / 2; i++) {
      const match = {
        matchId: `r1-m${i + 1}`,
        matchNumber: i + 1,
        player1: participants[i * 2] || null,
        player2: participants[i * 2 + 1] || null,
        winner: null,
        score: { player1: 0, player2: 0 },
        status: 'pending',
        scheduledTime: null,
        completedAt: null
      };
      
      // Auto-advance if bye
      if (!match.player2 && match.player1) {
        match.winner = match.player1.userId;
        match.status = 'completed';
        match.completedAt = new Date().toISOString();
      }
      
      firstRound.matches.push(match);
    }
    
    bracket.rounds.push(firstRound);
    
    // Create subsequent rounds
    for (let r = 2; r <= rounds; r++) {
      const round = {
        roundNumber: r,
        roundName: this.getRoundName(r, rounds),
        matches: []
      };
      
      const matchCount = Math.pow(2, rounds - r);
      for (let m = 0; m < matchCount; m++) {
        round.matches.push({
          matchId: `r${r}-m${m + 1}`,
          matchNumber: m + 1,
          player1: null,
          player2: null,
          winner: null,
          score: { player1: 0, player2: 0 },
          status: 'pending',
          scheduledTime: null,
          completedAt: null
        });
      }
      
      bracket.rounds.push(round);
    }
    
    // Advance any bye winners to next round
    this.advanceByeWinners(bracket);
    
    return bracket;
  },

  // Get round name based on position
  getRoundName(roundNumber, totalRounds) {
    const roundsFromEnd = totalRounds - roundNumber;
    switch (roundsFromEnd) {
      case 0: return 'Finals';
      case 1: return 'Semi-Finals';
      case 2: return 'Quarter-Finals';
      default: return `Round ${roundNumber}`;
    }
  },

  // Advance bye winners automatically
  advanceByeWinners(bracket) {
    const firstRound = bracket.rounds[0];
    if (bracket.rounds.length < 2) return;
    
    const secondRound = bracket.rounds[1];
    
    firstRound.matches.forEach((match, index) => {
      if (match.status === 'completed' && match.winner) {
        const nextMatchIndex = Math.floor(index / 2);
        const nextMatch = secondRound.matches[nextMatchIndex];
        const winner = match.player1?.userId === match.winner ? match.player1 : match.player2;
        
        if (index % 2 === 0) {
          nextMatch.player1 = winner;
        } else {
          nextMatch.player2 = winner;
        }
      }
    });
  },

  // Generate double elimination bracket
  generateDoubleEliminationBracket(participants) {
    return {
      format: 'double-elimination',
      winnersBracket: this.generateSingleEliminationBracket(participants),
      losersBracket: {
        rounds: [],
        matches: []
      },
      grandFinal: {
        matchId: 'grand-final',
        player1: null,
        player2: null,
        winner: null,
        score: { player1: 0, player2: 0 },
        needsReset: false,
        status: 'pending'
      },
      champion: null
    };
  },

  // Generate round-robin bracket
  generateRoundRobinBracket(participants) {
    const matches = [];
    let matchNumber = 1;
    
    for (let i = 0; i < participants.length; i++) {
      for (let j = i + 1; j < participants.length; j++) {
        matches.push({
          matchId: `rr-m${matchNumber}`,
          matchNumber: matchNumber++,
          player1: participants[i],
          player2: participants[j],
          winner: null,
          score: { player1: 0, player2: 0 },
          status: 'pending'
        });
      }
    }
    
    return {
      format: 'round-robin',
      matches,
      standings: participants.map(p => ({
        participant: p,
        wins: 0,
        losses: 0,
        draws: 0,
        points: 0,
        gamesPlayed: 0
      })),
      champion: null
    };
  },

  // Generate Swiss bracket
  generateSwissBracket(participants) {
    return {
      format: 'swiss',
      currentRound: 1,
      totalRounds: Math.ceil(Math.log2(participants.length)),
      rounds: [],
      standings: participants.map(p => ({
        participant: p,
        wins: 0,
        losses: 0,
        buchholz: 0,
        points: 0,
        opponents: []
      })),
      champion: null
    };
  },

  // Update match result
  async updateMatchResult(tournamentId, roundNumber, matchNumber, winnerId, score) {
    try {
      const tournament = await this.getTournament(tournamentId);
      const bracket = { ...tournament.bracket };
      
      // Find and update the specific match
      const round = bracket.rounds.find(r => r.roundNumber === roundNumber);
      if (!round) {
        throw new Error('Round not found');
      }
      
      const match = round.matches.find(m => m.matchNumber === matchNumber);
      if (!match) {
        throw new Error('Match not found');
      }
      
      // Update match details
      match.winner = winnerId;
      match.score = score;
      match.status = 'completed';
      match.completedAt = new Date().toISOString();
      
      // Advance winner to next round if applicable
      if (roundNumber < bracket.rounds.length) {
        const nextRound = bracket.rounds.find(r => r.roundNumber === roundNumber + 1);
        const nextMatchIndex = Math.floor((matchNumber - 1) / 2);
        const nextMatch = nextRound.matches[nextMatchIndex];
        
        const winner = match.player1?.userId === winnerId ? match.player1 : match.player2;
        
        if ((matchNumber - 1) % 2 === 0) {
          nextMatch.player1 = winner;
        } else {
          nextMatch.player2 = winner;
        }
      } else {
        // This was the final - set champion
        bracket.champion = winnerId;
      }
      
      // Check if tournament is complete
      const isComplete = bracket.champion !== null;
      
      // Update tournament
      await this.updateTournament(tournamentId, { 
        bracket,
        ...(isComplete && { status: 'completed', completedAt: serverTimestamp() })
      });
      
      return { success: true, isComplete };
    } catch (error) {
      console.error('Error updating match result:', error);
      throw error;
    }
  },

  // Get bracket for a tournament
  async getTournamentBracket(tournamentId) {
    try {
      const tournament = await this.getTournament(tournamentId);
      return tournament.bracket;
    } catch (error) {
      console.error('Error fetching tournament bracket:', error);
      throw error;
    }
  },

  // Check if user can register for tournament
  canRegisterForTournament(tournament, userId) {
    if (!tournament) return { canRegister: false, reason: 'Tournament not found' };
    if (!userId) return { canRegister: false, reason: 'Must be logged in to register' };
    
    // Check if already registered
    if (tournament.registeredUsers?.includes(userId)) {
      return { canRegister: false, reason: 'Already registered' };
    }
    
    // Check if on waitlist
    if (tournament.waitlist?.some(w => w.userId === userId)) {
      return { canRegister: false, reason: 'Already on waitlist' };
    }
    
    // Check registration deadline
    if (tournament.registrationDeadline) {
      const deadline = new Date(tournament.registrationDeadline);
      if (new Date() > deadline) {
        return { canRegister: false, reason: 'Registration deadline has passed' };
      }
    }
    
    // Check tournament status
    if (['in_progress', 'completed', 'cancelled'].includes(tournament.status)) {
      return { canRegister: false, reason: 'Tournament is not accepting registrations' };
    }
    
    return { canRegister: true, reason: null };
  }
};

export default tournamentService;
