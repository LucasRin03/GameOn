import { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, View, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import ThemedView from '../components/ThemedView';
import ThemedText from '../components/ThemedText';

// Reuse the fetchMatches stub
async function fetchMatches({ location, skillLevel, date }) {
  // TODO: Replace with real API or DB call
  // For now, return a fake empty array to simulate no matches
  // You can later connect this to Firebase or your backend
  return [];
}

const SearchResults = () => {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [matches, setMatches] = useState(null); // null = loading, [] = loaded but empty

  useEffect(() => {
    const loadMatches = async () => {
      const result = await fetchMatches({
        location: params.location,
        skillLevel: params.skillLevel,
        date: params.date ? new Date(params.date) : undefined,
      });
      setMatches(result);
    };
    loadMatches();
  }, [params]);

  if (matches === null) {
    return (
      <ThemedView style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" />
        <ThemedText style={styles.loadingText}>Loading matches...</ThemedText>
      </ThemedView>
    );
  }

  if (matches.length === 0) {
    return (
      <ThemedView style={styles.container}>
        <ThemedText style={styles.noMatchesText}>No matches found for your criteria.</ThemedText>
        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/find-matches')}>
          <ThemedText style={styles.backButtonText}>Back to Find Matches</ThemedText>
        </TouchableOpacity>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollView}>
        <ThemedText style={styles.title}>Available Matches</ThemedText>
        {matches.map((match, idx) => (
          <View key={idx} style={styles.matchCard}>
            {/* Render match details here */}
            <ThemedText>{JSON.stringify(match)}</ThemedText>
          </View>
        ))}
      </ScrollView>
      <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/find-matches')}>
        <ThemedText style={styles.backButtonText}>Back to Find Matches</ThemedText>
      </TouchableOpacity>
    </ThemedView>
  );
};

export default SearchResults;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#fff',
  },
  scrollView: {
    paddingVertical: 20,
    width: '100%',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  matchCard: {
    backgroundColor: '#f5f5f5',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    width: '100%',
  },
  noMatchesText: {
    fontSize: 18,
    color: '#888',
    marginBottom: 20,
    textAlign: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#888',
    marginTop: 10,
  },
  backButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
    width: '100%',
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
}); 