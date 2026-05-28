import React, { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { isOverflowing, Marble } from './src/utils/gameLogic';

/**
 * Overflow Logic Visual Tester
 * This allows you to manually trigger the overflow logic with specific mock scenarios
 * to see exactly how the rules behave for Circle vs Square vs Hexagon.
 */
export default function OverflowTester() {
  const [result, setResult] = useState<string | null>(null);
  
  const centerX = 200;
  const radius = 100;
  const rimY = 300;

  const runTest = (shape: 'circle' | 'square' | 'hexagon', description: string, marbles: Marble[]) => {
    const isFull = isOverflowing(marbles, rimY, centerX, radius, shape);
    setResult(`[${shape.toUpperCase()}] ${description}\n\nOutcome: ${isFull ? '🔥 OVERFLOW' : '✅ STABLE'}`);
  };

  const scenarios = {
    circle: [
      {
        name: 'Normal Pile (3 settled)',
        marbles: [
          { position: { x: centerX - 24, y: rimY - 8 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY - 10 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX + 24, y: rimY - 6 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 50 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 80 }, velocity: { x: 0, y: 0 } },
        ]
      },
      {
        name: 'Early Warning (Only 2)',
        marbles: [
          { position: { x: centerX - 20, y: rimY - 8 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX + 20, y: rimY - 6 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 50 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 80 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 100 }, velocity: { x: 0, y: 0 } },
        ]
      }
    ],
    square: [
      {
        name: 'Settled on Rim (2 marbles)',
        marbles: [
          { position: { x: centerX - 92, y: rimY + 2 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX + 92, y: rimY - 6 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 50 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 80 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 100 }, velocity: { x: 0, y: 0 } },
        ]
      },
      {
        name: 'Active Spill Over Wall',
        marbles: [
          { position: { x: centerX + 86, y: rimY - 4 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX + 110, y: rimY - 2 }, velocity: { x: 0, y: 0 } }, // Outside wall
          { position: { x: centerX, y: rimY + 50 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 80 }, velocity: { x: 0, y: 0 } },
          { position: { x: centerX, y: rimY + 100 }, velocity: { x: 0, y: 0 } },
        ]
      }
    ]
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Overflow Logic Tester</Text>
      
      {Object.entries(scenarios).map(([shape, tests]) => (
        <View key={shape} style={styles.section}>
          <Text style={styles.sectionTitle}>{shape.toUpperCase()}</Text>
          {tests.map((t) => (
            <TouchableOpacity 
              key={t.name} 
              style={styles.button} 
              onPress={() => runTest(shape as any, t.name, t.marbles)}
            >
              <Text style={styles.buttonText}>{t.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ))}

      {result && (
        <View style={styles.resultBox}>
          <Text style={styles.resultText}>{result}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A', padding: 20 },
  header: { color: '#FFF', fontSize: 24, fontWeight: '900', marginBottom: 20, textAlign: 'center' },
  section: { marginBottom: 20 },
  sectionTitle: { color: '#6366F1', fontWeight: '800', marginBottom: 10 },
  button: { backgroundColor: '#1E293B', padding: 15, borderRadius: 8, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: '#6366F1' },
  buttonText: { color: '#F8FAFC', fontWeight: 'bold' },
  resultBox: { backgroundColor: '#334155', padding: 20, borderRadius: 12, marginTop: 10 },
  resultText: { color: '#22D3EE', fontSize: 16, fontWeight: '800', lineHeight: 24 }
});
