import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Dimensions, SafeAreaView, ImageBackground, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import Matter from 'matter-js';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { createPhysicsEngine, spawnMarble, BowlShape } from '../physics/Engine';
import { logTap } from '../lib/supabase';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { Zap, Users, Palette, HelpCircle, ArrowRight } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

const SKIN_CONFIG: Record<string, { name: string; bg: any; bgColor?: string; bowlColor: string; marbleBase: string; boostColor: string }> = {
  granite: {
    name: 'Classic Granite',
    bg: require('../../assets/textures/granite.jpg'),
    bowlColor: 'rgba(255, 255, 255, 0.15)',
    marbleBase: '#6366F1',
    boostColor: '#F59E0B',
  },
  obsidian: {
    name: 'Deep Obsidian',
    bg: null,
    bgColor: '#020617',
    bowlColor: 'rgba(99, 102, 241, 0.1)',
    marbleBase: '#10B981',
    boostColor: '#EC4899',
  }
};

const BOWL_LEVELS: { shape: BowlShape; title: string }[] = [
  { shape: 'circle', title: 'The Glass Basin' },
  { shape: 'square', title: 'The Cube' },
  { shape: 'hexagon', title: 'The Crystal Cell' },
];

export default function OnyxMarbles() {
  const [level, setLevel] = useState(0);
  const [engineObj, setEngineObj] = useState<any>(null);
  const [marbles, setMarbles] = useState<any[]>([]);
  const [isBoostActive, setIsBoostActive] = useState(false);
  const [currentSkin, setCurrentSkin] = useState<keyof typeof SKIN_CONFIG>('granite');
  
  // Guessing Mechanic
  const [showGuessModal, setShowGuessModal] = useState(true);
  const [userGuess, setUserGuess] = useState('');
  const [activeGuess, setActiveGuess] = useState<number | null>(null);
  const [overflowCount, setOverflowCount] = useState<number | null>(null);
  const [bonusPoints, setBonusPoints] = useState(0);

  const requestRef = useRef<number>();

  useEffect(() => {
    initLevel(level);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [level]);

  const initLevel = (lvlIdx: number) => {
    const shape = BOWL_LEVELS[lvlIdx % BOWL_LEVELS.length].shape;
    const setup = createPhysicsEngine(shape);
    setEngineObj(setup);
    setMarbles([]);
    setOverflowCount(null);
    setShowGuessModal(true);

    const update = () => {
      Matter.Engine.update(setup.engine, 1000 / 60);
      const currentMarbles = setup.world.bodies.filter(b => b.label === 'marble');
      setMarbles([...currentMarbles]);

      // Overflow Detection
      const overflowed = currentMarbles.find(m => m.position.y < setup.rimY);
      if (overflowed && !overflowCount) {
        handleOverflow(currentMarbles.length);
      }

      requestRef.current = requestAnimationFrame(update);
    };
    
    requestRef.current = requestAnimationFrame(update);
  };

  const handleOverflow = (count: number) => {
    setOverflowCount(count);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    // Calculate Bonus
    if (activeGuess) {
      const diff = Math.abs(activeGuess - count);
      let bonus = 0;
      if (diff === 0) bonus = 1000;
      else if (diff <= 3) bonus = 500;
      else if (diff <= 10) bonus = 100;
      setBonusPoints(prev => prev + bonus);
    }
  };

  const submitGuess = () => {
    const val = parseInt(userGuess);
    if (!isNaN(val)) {
      setActiveGuess(val);
      setShowGuessModal(false);
      setUserGuess('');
    }
  };

  const nextLevel = () => {
    setLevel(prev => prev + 1);
  };

  const handlePress = (evt: any) => {
    if (showGuessModal || overflowCount) return;
    const { locationX, locationY } = evt.nativeEvent;
    logTap(locationX, locationY);
    
    if (engineObj) {
      const skin = SKIN_CONFIG[currentSkin];
      spawnMarble(
        engineObj.world, 
        locationX, 
        locationY, 
        isBoostActive ? skin.boostColor : skin.marbleBase,
        isBoostActive
      );
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const skin = SKIN_CONFIG[currentSkin];
  const currentLevelInfo = BOWL_LEVELS[level % BOWL_LEVELS.length];

  return (
    <SafeAreaView style={styles.container}>
      <ImageBackground 
        source={skin.bg} 
        style={[styles.background, { backgroundColor: skin.bgColor || '#0F172A' }]}
        resizeMode="cover"
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>{currentLevelInfo.title}</Text>
            <Text style={styles.skinSub}>LEVEL {level + 1} • {skin.name}</Text>
          </View>
          <View style={styles.stats}>
            <Text style={styles.statsText}>COUNT: {marbles.length}</Text>
            {activeGuess && <Text style={styles.guessText}>GUESS: {activeGuess}</Text>}
          </View>
        </View>

        <TouchableOpacity 
          activeOpacity={1} 
          style={styles.gameArea} 
          onPress={handlePress}
        >
          {/* Rim Line (Visual Hint) */}
          {engineObj && (
            <View style={[styles.rimLine, { top: engineObj.rimY }]} />
          )}

          {/* Render Marbles */}
          {marbles.map((m) => (
            <View
              key={m.id}
              style={[
                styles.marble,
                {
                  left: m.position.x - m.circleRadius,
                  top: m.position.y - m.circleRadius,
                  width: m.circleRadius * 2,
                  height: m.circleRadius * 2,
                  borderRadius: m.circleRadius,
                  backgroundColor: m.render.fillStyle,
                }
              ]}
            />
          ))}

          {overflowCount && (
            <BlurView intensity={80} style={styles.gameOverOverlay}>
              <Text style={styles.resultTitle}>OVERFLOW!</Text>
              <Text style={styles.resultText}>Total Marbles: {overflowCount}</Text>
              <Text style={styles.resultText}>Your Guess: {activeGuess}</Text>
              <Text style={styles.bonusText}>+{bonusPoints} Bonus Pts</Text>
              <TouchableOpacity style={styles.nextButton} onPress={nextLevel}>
                <Text style={styles.nextButtonText}>NEXT LEVEL</Text>
                <ArrowRight size={20} color="#FFF" />
              </TouchableOpacity>
            </BlurView>
          )}
        </TouchableOpacity>

        {/* Guess Modal */}
        <Modal visible={showGuessModal} transparent animationType="fade">
          <BlurView intensity={100} style={styles.modalOverlay}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContent}>
              <HelpCircle size={48} color="#6366F1" style={{ marginBottom: 20 }} />
              <Text style={styles.modalTitle}>Predict the Capacity</Text>
              <Text style={styles.modalSub}>How many marbles fit in this {currentLevelInfo.shape} bowl?</Text>
              <TextInput
                style={styles.input}
                keyboardType="number-pad"
                placeholder="Enter guess..."
                placeholderTextColor="#64748B"
                value={userGuess}
                onChangeText={setUserGuess}
                autoFocus
              />
              <TouchableOpacity style={styles.submitButton} onPress={submitGuess}>
                <Text style={styles.submitButtonText}>SET PREDICTION</Text>
              </TouchableOpacity>
            </KeyboardAvoidingView>
          </BlurView>
        </Modal>

        <View style={styles.controls}>
          <TouchableOpacity style={styles.iconButton} onPress={() => setCurrentSkin(currentSkin === 'granite' ? 'obsidian' : 'granite')}>
            <Palette size={24} color="#F8FAFC" />
          </TouchableOpacity>
          <View style={styles.spacer} />
          <TouchableOpacity 
            style={[styles.boostButton, isBoostActive && { backgroundColor: skin.boostColor }]} 
            onPress={() => setIsBoostActive(!isBoostActive)}
          >
            <Zap size={20} color={isBoostActive ? "#000" : skin.boostColor} />
          </TouchableOpacity>
        </View>
      </ImageBackground>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  background: { flex: 1 },
  header: { padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  title: { color: '#F8FAFC', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  skinSub: { color: 'rgba(248, 250, 252, 0.6)', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  stats: { alignItems: 'flex-end' },
  statsText: { color: '#F8FAFC', fontWeight: '800', fontSize: 12 },
  guessText: { color: '#F59E0B', fontWeight: '800', fontSize: 10 },
  gameArea: { flex: 1 },
  rimLine: { position: 'absolute', width: '100%', height: 1, borderStyle: 'dashed', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  marble: { position: 'absolute', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.3)' },
  gameOverOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  resultTitle: { color: '#EF4444', fontSize: 32, fontWeight: '900', marginBottom: 20 },
  resultText: { color: '#F8FAFC', fontSize: 18, fontWeight: '600' },
  bonusText: { color: '#10B981', fontSize: 24, fontWeight: '800', marginTop: 10, marginBottom: 30 },
  nextButton: { flexDirection: 'row', backgroundColor: '#6366F1', padding: 16, paddingHorizontal: 32, borderRadius: 32, alignItems: 'center', gap: 12 },
  nextButtonText: { color: '#FFF', fontWeight: '800' },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#1E293B', width: '80%', padding: 30, borderRadius: 24, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  modalTitle: { color: '#F8FAFC', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  modalSub: { color: '#94A3B8', fontSize: 12, textAlign: 'center', marginBottom: 20 },
  input: { backgroundColor: '#0F172A', width: '100%', padding: 16, borderRadius: 12, color: '#F8FAFC', textAlign: 'center', fontSize: 18, fontWeight: '700', marginBottom: 20 },
  submitButton: { backgroundColor: '#6366F1', width: '100%', padding: 16, borderRadius: 12, alignItems: 'center' },
  submitButtonText: { color: '#FFF', fontWeight: '800' },
  controls: { padding: 20, flexDirection: 'row', gap: 12 },
  iconButton: { backgroundColor: 'rgba(30, 41, 59, 0.8)', width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  boostButton: { backgroundColor: 'rgba(30, 41, 59, 0.8)', width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  spacer: { flex: 1 }
});
