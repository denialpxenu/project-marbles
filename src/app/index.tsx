import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Dimensions, ImageBackground, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Matter from 'matter-js';
import { createPhysicsEngine, spawnMarble, BowlShape } from '../physics/Engine';
import { supabase, logTap } from '../lib/supabase';
import Auth from '../components/Auth';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { calculateBonusPoints, isOverflowing } from '../utils/gameLogic';
import { Zap, Palette, HelpCircle, ArrowRight, LogOut, Cloud } from 'lucide-react-native';
import { Session } from '@supabase/supabase-js';

const { width, height } = Dimensions.get('window');

const SKIN_CONFIG: Record<string, { name: string; bg: any; bgColor?: string; bowlColor: string; marbleBase: string; boostColor: string }> = {
  granite: {
    name: 'Classic Granite',
    bg: null, // Temporarily disabled for web bundling troubleshooting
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

const colors = {
  accent: '#02C39A',
};

/** Pure helper: count marbles inside the bowl. Does not mutate the bodies. */
function countInBowl(marbles: any[], centerX: number, centerY: number, radius: number): number {
  const r2 = radius * radius * 1.05;
  let count = 0;
  for (const m of marbles) {
    if (m.position.y < centerY) continue;
    const dx = m.position.x - centerX;
    const dy = m.position.y - centerY;
    if (dx * dx + dy * dy <= r2) count++;
  }
  return count;
}

export default function OnyxMarbles() {
  const [session, setSession] = useState<Session | null>(null);
  const [level, setLevel] = useState(0);
  const [engineObj, setEngineObj] = useState<any>(null);
  const [marbles, setMarbles] = useState<any[]>([]);
  const [isBoostActive, setIsBoostActive] = useState(false);
  const [currentSkin, setCurrentSkin] = useState<keyof typeof SKIN_CONFIG>('granite');
  const [isSyncing, setIsSyncing] = useState(false);
  
  // Guessing Mechanic
  const [showGuessModal, setShowGuessModal] = useState(true);
  const [userGuess, setUserGuess] = useState('');
  const [activeGuess, setActiveGuess] = useState<number | null>(null);
  const [overflowCount, setOverflowCount] = useState<number | null>(null);
  const [bonusPoints, setBonusPoints] = useState(0);

  const [gameArea, setGameArea] = useState<{ width: number; height: number } | null>(null);

  const requestRef = useRef<number>();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
  }, []);

  useEffect(() => {
    // Wait until the game area has been measured so the bowl is sized to fit
    // the actual visible region (below the safe-area header, above the boost button).
    if (!gameArea) return;
    initLevel(level);

    return () => cancelAnimationFrame(requestRef.current!);
  }, [level, session, gameArea]);

  // Real-time Sync Effect
  useEffect(() => {
    if (!session || !isSyncing) return;

    const channel = supabase.channel(`bowl_${session.user.id}`)
      .on('broadcast', { event: 'sync_marbles' }, ({ payload }) => {
        // Only update if we aren't the leader (simplified for now)
        // In a true "Real-time" setup, we'd handle leader election
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, isSyncing]);

  const initLevel = (lvlIdx: number) => {
    if (!gameArea) return;
    const shape = BOWL_LEVELS[lvlIdx % BOWL_LEVELS.length].shape;
    const setup = createPhysicsEngine(shape, gameArea.width, gameArea.height);
    setEngineObj(setup);
    setMarbles([]);
    setOverflowCount(null);
    setShowGuessModal(false); // FORCED FALSE FOR TESTING

    const update = () => {
      Matter.Engine.update(setup.engine, 1000 / 60);
      const allMarbles: any[] = setup.world.bodies.filter((b: any) => b.label === 'marble');
      setMarbles(allMarbles);

      // Broadcast state if syncing
      if (isSyncing && session) {
        // We could broadcast positions here, but throttling is required
      }

      // Overflow Detection
      if (!overflowCount && isOverflowing(allMarbles, setup.rimY, setup.centerX, setup.radius)) {
        const inBowlCount = countInBowl(allMarbles, setup.centerX, setup.centerY, setup.radius);
        handleOverflow(inBowlCount);
      }

      requestRef.current = requestAnimationFrame(update);
    };
    
    requestRef.current = requestAnimationFrame(update);
  };

  const handleOverflow = (count: number) => {
    setOverflowCount(count);
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    const bonus = calculateBonusPoints(activeGuess, count);
    setBonusPoints((prev) => prev + bonus);
  };

  const submitGuess = () => {
    let val = parseInt(userGuess);
    if (isNaN(val)) {
      val = 0; // Default to 0 so the user can bypass if they just hit submit
    }
    setActiveGuess(val);
    setShowGuessModal(false);
    setUserGuess('');
  };

  const nextLevel = () => {
    setLevel((prev) => prev + 1);
  };

  const handlePress = (evt: any) => {
    if (showGuessModal || overflowCount) return;

    // Support both Web (nativeEvent) and App (nativeEvent/locationX).
    // CRITICAL: RN recycles the SyntheticEvent after onPress fires, so by the
    // time this handler runs on rapid taps, locationX/Y are zeroed out — not
    // undefined. That's why a `?? fallback` doesn't catch it. We have to:
    //   (a) use onPressIn (fires immediately on touch-down, before recycling)
    //   (b) reject any tap that came back at (0, 0) as a recycled event
    const ne = evt.nativeEvent;
    const rawX = ne.offsetX ?? ne.locationX ?? ne.pageX;
    const rawY = ne.offsetY ?? ne.locationY ?? ne.pageY;
    if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return;
    // Reject coordinates within 10px of the origin — no real human taps the
    // literal top-left pixel; this is a recycled-event artifact.
    if (rawX < 10 && rawY < 10) return;
    const locationX = rawX as number;
    const locationY = rawY as number;

    logTap(locationX, locationY, session?.user.id);

    if (engineObj) {
      const skin = SKIN_CONFIG[currentSkin];
      // Tiny jitter so rapid taps on the same spot don't form a perfect tower.
      const jitter = (Math.random() - 0.5) * 6;
      spawnMarble(
        engineObj.world,
        locationX + jitter,
        locationY,
        isBoostActive ? skin.boostColor : skin.marbleBase,
        isBoostActive
      );
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  // if (!session) return <Auth />;
  const skin = SKIN_CONFIG[currentSkin];
  const currentLevelInfo = BOWL_LEVELS[level % BOWL_LEVELS.length];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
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
            <View style={styles.counterPill}>
              <Text style={styles.counterNumber}>{engineObj ? countInBowl(marbles, engineObj.centerX, engineObj.centerY, engineObj.radius) : 0}</Text>
              <Text style={styles.counterLabel}>MARBLES</Text>
            </View>
            {activeGuess ? <Text style={styles.guessText}>GUESS: {activeGuess}</Text> : null}
          </View>
        </View>

        <TouchableOpacity 
          activeOpacity={1} 
          style={styles.gameArea} 
          onPressIn={handlePress}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            // Only set if not already known, or if it changed (e.g. rotation).
            if (!gameArea || gameArea.width !== width || gameArea.height !== height) {
              setGameArea({ width, height });
            }
          }}
        >
          {engineObj && (
            <View style={[styles.rimLine, { top: engineObj.rimY, pointerEvents: 'none' }]} />
          )}

          {/* Render the static bowl parts so the user can see them! */}
          {engineObj && engineObj.staticBodies.filter((b: any) => b.label === 'glass-bowl' || b.label === 'countertop').map((b: any) => {
            const w = b.plugin?.w ?? (b.bounds.max.x - b.bounds.min.x);
            const h = b.plugin?.h ?? (b.bounds.max.y - b.bounds.min.y);
            const isBowl = b.label === 'glass-bowl';
            return (
              <View
                key={b.id}
                style={{
                  pointerEvents: 'none',
                  position: 'absolute',
                  left: b.position.x - w / 2,
                  top: b.position.y - h / 2,
                  width: w,
                  height: h,
                  backgroundColor: isBowl ? '#22D3EE' : '#64748B',
                  borderWidth: 2,
                  borderColor: isBowl ? '#0E7490' : '#1E293B',
                  transform: [{ rotate: `${b.angle}rad` }],
                  zIndex: 5,
                }}
              />
            );
          })}

          {/* DEBUG: confirm bowl bodies exist */}
          {engineObj && (
            <View style={{ position: 'absolute', top: 5, left: 5, backgroundColor: 'rgba(0,0,0,0.7)', padding: 4, zIndex: 100 }}>
              <Text style={{ color: '#fff', fontSize: 10 }}>
                Bowl parts: {engineObj.staticBodies.filter((b: any) => b.label === 'glass-bowl').length} | RimY: {Math.round(engineObj.rimY)}
              </Text>
            </View>
          )}

          {marbles.map((m: any) => (
            <View
              key={m.id}
              style={[
                styles.marble,
                {
                  pointerEvents: 'none',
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
          
          <TouchableOpacity 
            style={[styles.iconButton, isSyncing && { backgroundColor: colors.accent }]} 
            onPress={() => setIsSyncing(!isSyncing)}
          >
            <Cloud size={24} color={isSyncing ? "#000" : "#F8FAFC"} />
          </TouchableOpacity>

          <View style={styles.spacer} />
          
          <TouchableOpacity 
            style={[styles.boostButton, isBoostActive && { backgroundColor: skin.boostColor }]} 
            onPress={() => setIsBoostActive(!isBoostActive)}
          >
            <Zap size={20} color={isBoostActive ? "#000" : skin.boostColor} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={() => {
            if (session) {
                supabase.auth.signOut();
            } else {
                window.location.reload();
            }
          }}>
            <LogOut size={24} color="#F8FAFC" />
          </TouchableOpacity>
        </View>
      </ImageBackground>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  background: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', zIndex: 10 },
  title: { color: '#F8FAFC', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  skinSub: { color: 'rgba(248, 250, 252, 0.6)', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  stats: { alignItems: 'flex-end' },
  statsText: { color: '#F8FAFC', fontWeight: '800', fontSize: 12 },
  counterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderColor: '#22D3EE',
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  counterNumber: { color: '#22D3EE', fontSize: 22, fontWeight: '900', letterSpacing: 0.5, marginRight: 6 },
  counterLabel: { color: 'rgba(248, 250, 252, 0.85)', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  guessText: { color: '#F59E0B', fontWeight: '800', fontSize: 10, marginTop: 4 },
  gameArea: { flex: 1, zIndex: 1 },
  rimLine: { position: 'absolute', width: '100%', height: 1, borderStyle: 'dashed', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  marble: { position: 'absolute', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.3)' },
  gameOverOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', zIndex: 20 },
  resultTitle: { color: '#EF4444', fontSize: 32, fontWeight: '900', marginBottom: 20 },
  resultText: { color: '#F8FAFC', fontSize: 18, fontWeight: '600' },
  bonusText: { color: '#10B981', fontSize: 24, fontWeight: '800', marginTop: 10, marginBottom: 30 },
  nextButton: { flexDirection: 'row', backgroundColor: '#6366F1', padding: 16, paddingHorizontal: 32, borderRadius: 32, alignItems: 'center', gap: 12 },
  nextButtonText: { color: '#FFF', fontWeight: '800' },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', zIndex: 50 },
  modalContent: { backgroundColor: '#1E293B', width: '80%', padding: 30, borderRadius: 24, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  modalTitle: { color: '#F8FAFC', fontSize: 20, fontWeight: '800', marginBottom: 8 },
  modalSub: { color: '#94A3B8', fontSize: 12, textAlign: 'center', marginBottom: 20 },
  input: { backgroundColor: '#0F172A', width: '100%', padding: 16, borderRadius: 12, color: '#F8FAFC', textAlign: 'center', fontSize: 18, fontWeight: '700', marginBottom: 20 },
  submitButton: { backgroundColor: '#6366F1', width: '100%', padding: 16, borderRadius: 12, alignItems: 'center' },
  submitButtonText: { color: '#FFF', fontWeight: '800' },
  controls: { padding: 20, flexDirection: 'row', gap: 12, zIndex: 10 },
  iconButton: { backgroundColor: 'rgba(30, 41, 59, 0.8)', width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', zIndex: 30 },
  boostButton: { backgroundColor: 'rgba(30, 41, 59, 0.8)', width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', zIndex: 30 },
  spacer: { flex: 1 }
});
