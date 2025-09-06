import React from 'react';
import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { DecisionsList } from '../../components/decisions/DecisionsList';
import { MyDecisionItem } from '@dcide/shared/types/api';

export default function DecisionsScreen() {
  const handleDecisionPress = (decision: MyDecisionItem) => {
    // Navigate to decision details
    router.push(`/decision/${decision.id}`);
  };

  return (
    <View style={styles.container}>
      <DecisionsList onDecisionPress={handleDecisionPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
});