import { collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db } from './firebaseConfig';

// Get the start of the current week (Monday)
export const getStartOfWeek = () => {
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday, 1 = Monday, etc.
  const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Adjust to get Monday
  const monday = new Date(now.setDate(diff));
  monday.setHours(0, 0, 0, 0);
  return monday;
};

// Get the end of the current week (Sunday)
export const getEndOfWeek = () => {
  const startOfWeek = getStartOfWeek();
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 6);
  endOfWeek.setHours(23, 59, 59, 999);
  return endOfWeek;
};

// Check how many matches a user has created this week
export const getUserWeeklyMatchCount = async (userId) => {
  try {
    const startOfWeek = getStartOfWeek();
    const endOfWeek = getEndOfWeek();
    
    console.log('🗓️ Checking matches for week:', {
      startOfWeek: startOfWeek.toISOString(),
      endOfWeek: endOfWeek.toISOString(),
      userId
    });
    
    // Get all matches by this user (can't do compound range queries in Firestore)
    const matchesRef = collection(db, 'matches');
    const q = query(
      matchesRef,
      where('createdBy', '==', userId)
    );
    
    const querySnapshot = await getDocs(q);
    console.log('📊 Total matches by user:', querySnapshot.size);
    
    // Filter matches created this week
    const thisWeekMatches = querySnapshot.docs.filter(doc => {
      const data = doc.data();
      const createdAt = data.createdAt;
      
      if (!createdAt) {
        console.log('⚠️ Match without createdAt:', doc.id);
        return false;
      }
      
      const matchDate = new Date(createdAt);
      const isThisWeek = matchDate >= startOfWeek && matchDate <= endOfWeek;
      
      console.log(`📅 Match ${doc.id}: ${createdAt} -> ${isThisWeek ? 'THIS WEEK' : 'OTHER WEEK'}`);
      
      return isThisWeek;
    });
    
    console.log('✅ Matches created this week:', thisWeekMatches.length);
    return thisWeekMatches.length;
  } catch (error) {
    console.error('Error checking weekly match count:', error);
    return 0;
  }
};

// Check if user can create a new match (returns true if allowed)
export const canCreateMatch = async (userId, weeklyLimit = 3) => {
  const currentCount = await getUserWeeklyMatchCount(userId);
  return currentCount < weeklyLimit;
};

// Get formatted message about match limits
export const getMatchLimitMessage = async (userId, weeklyLimit = 3) => {
  const currentCount = await getUserWeeklyMatchCount(userId);
  const remaining = weeklyLimit - currentCount;
  
  if (remaining <= 0) {
    return `You've reached your weekly limit of ${weeklyLimit} matches. Limit resets on Monday.`;
  }
  
  return `You can create ${remaining} more match${remaining !== 1 ? 'es' : ''} this week.`;
};

// Helper function to backfill missing createdAt fields for existing matches
export const backfillMissingCreatedAt = async () => {
  try {
    console.log('🔧 Checking for matches without createdAt...');
    
    const matchesRef = collection(db, 'matches');
    const snapshot = await getDocs(matchesRef);
    
    const matchesWithoutCreatedAt = [];
    
    snapshot.docs.forEach(docRef => {
      const data = docRef.data();
      if (!data.createdAt) {
        matchesWithoutCreatedAt.push({
          id: docRef.id,
          data: data
        });
      }
    });
    
    console.log(`🔍 Found ${matchesWithoutCreatedAt.length} matches without createdAt`);
    
    // Backfill using matchDate as a fallback
    for (const match of matchesWithoutCreatedAt) {
      const fallbackDate = match.data.matchDate || new Date().toISOString();
      
      await updateDoc(doc(db, 'matches', match.id), {
        createdAt: fallbackDate
      });
      
      console.log(`✅ Updated match ${match.id} with createdAt: ${fallbackDate}`);
    }
    
    return matchesWithoutCreatedAt.length;
  } catch (error) {
    console.error('Error backfilling createdAt:', error);
    return 0;
  }
};
