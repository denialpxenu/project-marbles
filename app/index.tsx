import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Dimensions, ImageBackground, Modal, TextInput, KeyboardAvoidingView, Platform, Animated, PanResponder, BackHandler, ToastAndroid } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Matter from 'matter-js';
import { createPhysicsEngine, spawnMarble, BowlShape } from '../src/physics/Engine';
import SmoothBowl from '../src/components/SmoothBowl';
import { supabase, logTap } from '../src/lib/supabase';
import Auth from '../src/components/Auth';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { calculateBonusPoints, isOverflowing, countInBowl } from '../src/utils/gameLogic';
import { Zap, Palette, HelpCircle, ArrowRight, LogOut, Cloud, Lock } from 'lucide-react-native';
import { Session } from '@supabase/supabase-js';
import { Svg, Path } from 'react-native-svg';
import { useMonetization } from '../src/monetization/MonetizationProvider';
import { playCue, setSoundEnabled, isSoundEnabled } from '../src/audio/SoundManager';
import { createSwipeExitDetector } from '../src/exit/SwipeExitDetector';
import { createTiltGravity } from '../src/physics/TiltGravity';
import { Accelerometer } from 'expo-sensors';
import { SKINS as CATALOG_SKINS, isUnlocked } from '../src/content/catalog';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';

// Version line for OTA verification — shown in Credits.
// Build version comes from app.json; updateId is the EAS Update group ID (or "embedded" pre-OTA).
const APP_VERSION = (Constants.expoConfig?.version as string | undefined) ?? '1.0.0';
const OTA_TAG = 'v1.0.0+ota4'; // bump this each OTA push so users can see "is the update on?"

const { width, height } = Dimensions.get('window');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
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
  },
  // Locked skins — only renderable after IAP unlocks them. Visuals derive
  // from the catalog entry's marble + boost color IDs (matched against
  // catalog MARBLE_COLORS).
  metals: {
    name: 'Heavy Metals',
    bg: null,
    bgColor: '#0F172A',
    bowlColor: 'rgba(255, 215, 0, 0.18)',
    marbleBase: '#FFD700',
    boostColor: '#E5E4E2',
  },
  cosmic: {
    name: 'Cosmic Drift',
    bg: null,
    bgColor: '#1E1B4B',
    bowlColor: 'rgba(244, 114, 182, 0.2)',
    marbleBase: '#A78BFA',
    boostColor: '#F472B6',
  },
};

const BOWL_LEVELS: { shape: BowlShape; title: string }[] = [
  { shape: 'circle', title: 'The Glass Basin' },
  { shape: 'square', title: 'The Cube' },
  { shape: 'hexagon', title: 'The Crystal Cell' },
  { shape: 'inverted', title: 'The Inverted Vessel' },
];

const colors = {
  accent: '#02C39A',
  glass: '#67E8F9',
  glassFill: 'rgba(103, 232, 249, 0.15)',
  glassStroke: 'rgba(103, 232, 249, 0.8)',
  glassInner: 'rgba(103, 232, 249, 0.06)',
};

// Initial Y offset of the prediction modal — pushes it well below the top
// banner (level title + skin name) AND the LEVEL/marble-count pill row so
// neither is obscured. Was 120 in Build #16; wife testing flagged that as
// still covering header chrome on Pixel 9 Pro, so bumped to 180.
const INITIAL_MODAL_Y = 180;

/**
 * DraggablePredictionModal — the prediction card with finger-drag support.
 *
 * Why: the prediction modal sits on top of the play canvas. Players need to
 * see the bowl behind it to estimate capacity, and wife testing flagged the
 * static center-aligned position as obstructive. Pan with finger to move
 * the card wherever feels right; position resets on close.
 *
 * The drag handle is a thin pill at the top of the card — using PanResponder
 * on the entire card would steal focus from the TextInput. Restricting drag
 * to the handle preserves the natural input focus + keyboard behavior.
 */
function DraggablePredictionModal({
  children,
  initialY = INITIAL_MODAL_Y,
}: {
  children: React.ReactNode;
  initialY?: number;
}) {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: initialY })).current;
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.extractOffset();
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: () => {
        pan.flattenOffset();
        // Soft bounds: clamp Y so the card never goes off-screen at the top
        // (above the status bar) or completely below the screen.
        const { height: screenH } = Dimensions.get('window');
        const yVal = (pan.y as any)._value ?? 0;
        const clampedY = Math.max(0, Math.min(yVal, screenH - 200));
        if (clampedY !== yVal) {
          Animated.spring(pan.y, { toValue: clampedY, useNativeDriver: false, friction: 7 }).start();
        }
      },
    }),
  ).current;

  return (
    <Animated.View
      testID="prediction-card"
      style={[
        styles.modalContent,
        { transform: [{ translateX: pan.x }, { translateY: pan.y }] },
      ]}
    >
      <View
        testID="prediction-drag-handle"
        style={styles.dragHandle}
        {...panResponder.panHandlers}
      >
        <View style={styles.dragHandleBar} />
      </View>
      {children}
    </Animated.View>
  );
}

export default function OnyxMarbles() {
  const [session, setSession] = useState<Session | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [level, setLevel] = useState(0);
  const monetization = useMonetization();
  const [engineObj, setEngineObj] = useState<any>(null);
  const [marbles, setMarbles] = useState<any[]>([]);
  const [isBoostActive, setIsBoostActive] = useState(false);
  const [currentSkin, setCurrentSkin] = useState<keyof typeof SKIN_CONFIG>('granite');
  const [skinPickerOpen, setSkinPickerOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  
  // Guessing Mechanic
  const [showGuessModal, setShowGuessModal] = useState(false);
  const [userGuess, setUserGuess] = useState('');
  const [activeGuess, setActiveGuess] = useState<number | null>(null);
  const [overflowCount, setOverflowCount] = useState<number | null>(null);
  const [bonusPoints, setBonusPoints] = useState(0);

  const [gameArea, setGameArea] = useState<{ width: number; height: number } | null>(null);

  // Settings menu (opened via the exit button)
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);

  // Sound on/off — defaults to whatever SoundManager currently reports
  // (default true), and mirrors changes back to the singleton so audio
  // cues respect the user's choice.
  const [soundEnabled, setSoundEnabledState] = useState<boolean>(isSoundEnabled());
  useEffect(() => {
    setSoundEnabled(soundEnabled);
  }, [soundEnabled]);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [visualEffectsEnabled, setVisualEffectsEnabled] = useState(true);
  // Opt-in: phone-tilt-driven gravity. Off by default so the existing
  // fixed-down feel is preserved for new users; toggle in Settings.
  const [tiltGravityEnabled, setTiltGravityEnabled] = useState(false);

  const requestRef = useRef<number | undefined>(undefined);
  const lastInitRef = useRef<{ level: number; width: number } | null>(null);
  const overflowFiredRef = useRef<boolean>(false);
  const lastTapAtRef = useRef<number>(0);

  // Double-press-back-to-exit. Android's edge-swipe-from-screen-side IS the
  // system back gesture (introduced in Android 10). PanResponder bands on
  // those edges lose to the OS — the system fires BACK before our JS sees
  // anything. So we override at the BackHandler layer instead: first back
  // press shows a hint toast and arms the detector; second back press inside
  // EXIT_WINDOW_MS calls exitApp(). Press anywhere outside the window cycles
  // back to "armed", same as the swipe version.
  //
  // This covers BOTH the on-screen back button AND the edge-swipe gesture,
  // since Android 10+ maps both to the same hardwareBackPress event.
  // The PanResponder edge bands are gone — they couldn't beat the OS anyway.
  const swipeExitRef = useRef(
    createSwipeExitDetector({
      onExit: () => {
        try {
          BackHandler.exitApp();
        } catch {
          /* swallow: dev environment, not a real device */
        }
      },
    })
  );

  // Tilt-gravity smoother. The ref persists across renders so the LPF
  // doesn't reset on every re-render. We push fresh samples into it from
  // the Accelerometer subscription effect below, and read its current
  // value inside the physics tick.
  const tiltGravityRef = useRef(createTiltGravity());

  // Ref mirror of tiltGravityEnabled. The physics RAF closure is created
  // inside the engine-setup effect and captures the variable at engine-
  // creation time — without this ref, toggling the setting at runtime does
  // nothing on the current level (only takes effect when the level changes
  // and the engine is re-built). Build #20 wild bug: gravity toggle did
  // nothing on level 1, "worked" on level 2 for exactly this reason.
  const tiltGravityEnabledRef = useRef(tiltGravityEnabled);
  useEffect(() => {
    tiltGravityEnabledRef.current = tiltGravityEnabled;
  }, [tiltGravityEnabled]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // handleSwipe with synthetic dx=MIN_SWIPE_DX+1 (real swipe distance is
      // irrelevant; the OS already validated the gesture for us). Returning
      // true tells Android we consumed the event and to NOT exit the app
      // unless the detector decided this was the second press.
      const triggered = swipeExitRef.current.handleSwipe({
        dx: 100,
        edge: 'left',
      });
      if (!triggered && Platform.OS === 'android') {
        ToastAndroid.show('Press back again to exit', ToastAndroid.SHORT);
      }
      // Always return true: we own back-press handling on this screen. If
      // the detector triggered exit, BackHandler.exitApp already fired.
      return true;
    });
    return () => sub.remove();
  }, []);

  // Accelerometer subscription. Active only when tilt-gravity is enabled,
  // so users who keep it off pay zero battery/CPU cost. 60Hz update interval
  // matches our physics tick — anything faster wastes samples between ticks
  // and just feeds the LPF redundant data.
  useEffect(() => {
    if (!tiltGravityEnabled) {
      // Disabling resets to fixed-down so the next physics tick gets a
      // clean (0,1) gravity, not a stale tilted vector.
      tiltGravityRef.current.reset();
      return;
    }
    Accelerometer.setUpdateInterval(1000 / 60);
    const sub = Accelerometer.addListener((sample) => {
      tiltGravityRef.current.update(sample);
    });
    return () => sub.remove();
  }, [tiltGravityEnabled]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
  }, []);

  useEffect(() => {
    // Wait until the user has pressed Start AND the game area has been measured.
    if (!gameStarted || !gameArea) return;

    // Only re-init when the level or the game-area WIDTH changes. Height changes
    // are usually triggered by the keyboard showing/hiding around the prediction
    // modal — re-initing on those re-opens the modal and traps the user in a loop.
    // The cleanup function ALSO runs on every dep change, so it must NOT cancel
    // RAF when we're skipping init — otherwise the physics loop dies and marbles
    // stop falling after the keyboard dismisses.
    const last = lastInitRef.current;
    if (last && last.level === level && last.width === gameArea.width) return;
    lastInitRef.current = { level, width: gameArea.width };

    initLevel(level);
  }, [gameStarted, level, session, gameArea]);

  // Tear down the physics loop only on unmount.
  useEffect(() => {
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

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
    // Cancel any prior physics loop so we don't run two engines in parallel.
    if (requestRef.current) cancelAnimationFrame(requestRef.current);

    const shape = BOWL_LEVELS[lvlIdx % BOWL_LEVELS.length].shape;
    const setup = createPhysicsEngine(shape, gameArea.width, gameArea.height);
    setEngineObj(setup);
    setMarbles([]);
    setOverflowCount(null);
    setActiveGuess(null);
    setShowGuessModal(true);
    // Reset the closure-stable overflow gate so the new level can fire again.
    overflowFiredRef.current = false;

    const update = () => {
      // Apply tilt-gravity if enabled. Read from the ref, NOT the captured
      // `tiltGravityEnabled` variable — see comment on tiltGravityEnabledRef
      // for the stale-closure rationale. When disabled, snap back to fixed-
      // down (0, 1.4) so the bowl isn't left with whatever tilt vector the
      // user last had when they turned the feature off mid-game.
      //
      // matter.js reads gravity from world.gravity, NOT engine.gravity
      // (Engine.create sets engine.world.gravity = {x:0,y:1}). Build #20
      // also wrote to the wrong property — the user-reported "marbles flew
      // up" bug was actually mostly the sign flip below, since both reads
      // landed on different objects. Now we write to world.gravity.
      const w = setup.world as any;
      if (tiltGravityEnabledRef.current) {
        const g = tiltGravityRef.current.getGravity();
        w.gravity.x = g.gx;
        w.gravity.y = g.gy;
      } else {
        w.gravity.x = 0;
        w.gravity.y = 1.4; // matches createPhysicsEngine() default
      }
      Matter.Engine.update(setup.engine, 1000 / 60);
      const allMarbles: any[] = setup.world.bodies.filter((b: any) => b.label === 'marble');
      setMarbles(allMarbles);

      // Broadcast state if syncing
      if (isSyncing && session) {
        // We could broadcast positions here, but throttling is required
      }

      // Overflow Detection — guard with a ref so the check survives closure capture
      // across level transitions. The state-based `overflowCount` would otherwise
      // remain stale (set on level 1) inside this closure when level 2 starts.
      if (!overflowFiredRef.current && isOverflowing(allMarbles, setup.rimY, setup.centerX, setup.radius, shape)) {
        overflowFiredRef.current = true;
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
    playCue('chime');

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
    const completed = level + 1;
    // Fire-and-forget; ad shows on every 5th level if enabled & not paid off
    monetization.notifyLevelCompleted(completed).catch(() => undefined);
    playCue('resonance');
    setLevel((prev) => prev + 1);
  };

  const handlePress = (evt: any) => {
    if (showGuessModal || overflowCount) return;

    // Throttle rapid taps. Without this, the gesture system logs
    // `Got DOWN touch before receiving UP or CANCEL` (build #9 logcat saw 13×
    // in a row) and we spawn one marble per touch frame which both spams
    // physics and makes the game feel unresponsive (queued momentum).
    // 60ms window = ~16 taps/sec cap, well above human comfortable tapping.
    const now = Date.now();
    if (now - lastTapAtRef.current < 60) return;
    lastTapAtRef.current = now;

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
      playCue('tick');
    }
  };

  const handleExit = () => {
    if (session) {
      supabase.auth.signOut();
    }
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    lastInitRef.current = null;
    overflowFiredRef.current = false;
    setSettingsMenuOpen(false);
    setCreditsOpen(false);
    setGameStarted(false);
    setLevel(0);
    setEngineObj(null);
    setMarbles([]);
    setOverflowCount(null);
    setActiveGuess(null);
    setBonusPoints(0);
    setShowGuessModal(false);
    setUserGuess('');
  };

  // if (!session) return <Auth />;
  const skin = SKIN_CONFIG[currentSkin];
  const currentLevelInfo = BOWL_LEVELS[level % BOWL_LEVELS.length];

  // Splash screen — shown before the user enters the game
  if (!gameStarted) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
        <View style={[styles.background, styles.splashRoot, { backgroundColor: skin.bgColor || '#0F172A' }]}>
          <Text style={styles.splashTitle}>Project Marbles</Text>
          <Text style={styles.splashSub}>Predict the Capacity. Drop the Marbles. Fill the Bowl.</Text>
          <TouchableOpacity
            style={styles.startButton}
            testID="start-button"
            onPress={() => {
              setShowGuessModal(true);
              setGameStarted(true);
            }}
          >
            <Text style={styles.startButtonText}>START PLAYING</Text>
            <ArrowRight size={20} color="#FFF" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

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
          testID="game-canvas"
          accessibilityState={{ selected: visualEffectsEnabled }}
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
          {engineObj && visualEffectsEnabled && (
            <View style={[styles.rimLine, { top: engineObj.rimY, pointerEvents: 'none' }]} />
          )}

          {/* Smooth glass bowl - replaces the 32-segment rectangles for clean rendering.
              Physics bodies remain discretized in the engine for proper collision detection. */}
          {engineObj && (
            <SmoothBowl
              centerX={engineObj.centerX}
              centerY={engineObj.centerY}
              radius={engineObj.radius}
              bowlStroke={colors.glassStroke}
              svgPath={engineObj.svgPath}
              vfxEnabled={visualEffectsEnabled}
            />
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
                },
                visualEffectsEnabled && {
                  // Subtle glow + lift when VFX is on
                  shadowColor: m.render.fillStyle,
                  shadowOpacity: 0.6,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 0 },
                  elevation: 4,
                  borderColor: 'rgba(255,255,255,0.4)',
                },
              ]}
            />
          ))}

          {overflowCount && (
            <BlurView intensity={visualEffectsEnabled ? 80 : 0} style={styles.gameOverOverlay}>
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
          <BlurView intensity={visualEffectsEnabled ? 40 : 0} style={styles.modalOverlay}>
            <DraggablePredictionModal>
              <HelpCircle size={48} color="#6366F1" style={{ marginBottom: 14 }} />
              <View style={styles.modalHud} testID="prediction-hud">
                <Text style={styles.modalHudPill}>LEVEL {level + 1}</Text>
                <Text style={styles.modalHudPill}>SCORE {bonusPoints}</Text>
              </View>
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
            </DraggablePredictionModal>
          </BlurView>
        </Modal>

        <View style={styles.controls}>
          <TouchableOpacity testID="skin-picker-button" style={styles.iconButton} onPress={() => setSkinPickerOpen(true)}>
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

          <TouchableOpacity testID="exit-button" style={styles.iconButton} onPress={() => setSettingsMenuOpen(true)}>
            <LogOut size={24} color="#F8FAFC" />
          </TouchableOpacity>
        </View>

        {/* Settings Menu (floating) */}
        <Modal visible={settingsMenuOpen} transparent animationType="fade" onRequestClose={() => setSettingsMenuOpen(false)}>
          <View style={styles.menuOverlay} testID="settings-menu">
            <View style={styles.menuPanel}>
              {!creditsOpen ? (
                <>
                  <Text style={styles.menuTitle}>SETTINGS</Text>

                  <TouchableOpacity
                    testID="vfx-toggle"
                    accessibilityRole="switch"
                    accessibilityState={{ checked: visualEffectsEnabled }}
                    style={styles.menuRow}
                    onPress={() => setVisualEffectsEnabled(v => !v)}
                  >
                    <Text style={styles.menuLabel}>Visual Effects</Text>
                    <View style={[styles.radio, visualEffectsEnabled && styles.radioOn]}>
                      {visualEffectsEnabled && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    testID="sound-toggle"
                    accessibilityRole="switch"
                    accessibilityState={{ checked: soundEnabled }}
                    style={styles.menuRow}
                    onPress={() => setSoundEnabledState(v => !v)}
                  >
                    <Text style={styles.menuLabel}>Sound</Text>
                    <View style={[styles.radio, soundEnabled && styles.radioOn]}>
                      {soundEnabled && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    testID="tilt-gravity-toggle"
                    accessibilityRole="switch"
                    accessibilityState={{ checked: tiltGravityEnabled }}
                    style={styles.menuRow}
                    onPress={() => setTiltGravityEnabled(v => !v)}
                  >
                    <Text style={styles.menuLabel}>Tilt Gravity</Text>
                    <View style={[styles.radio, tiltGravityEnabled && styles.radioOn]}>
                      {tiltGravityEnabled && <View style={styles.radioDot} />}
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    testID="credits-button"
                    style={styles.menuRow}
                    onPress={() => setCreditsOpen(true)}
                  >
                    <Text style={styles.menuLabel}>Credits</Text>
                    <ArrowRight size={18} color="#94A3B8" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    testID="menu-exit-to-splash"
                    style={[styles.menuRow, styles.menuRowDanger]}
                    onPress={handleExit}
                  >
                    <Text style={[styles.menuLabel, { color: '#EF4444' }]}>Exit to Splash</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    testID="menu-close"
                    style={styles.menuCloseBtn}
                    onPress={() => setSettingsMenuOpen(false)}
                  >
                    <Text style={styles.menuCloseText}>CLOSE</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.menuTitle}>CREDITS</Text>
                  <Text style={styles.creditsBody}>Project Marbles</Text>
                  <Text style={styles.creditsBy}>by Onyx Moon</Text>
                  <Text style={styles.creditsCopy}>© Onyx Moon LLC</Text>
                  <Text style={styles.creditsVersion} testID="credits-version">
                    {APP_VERSION} · {OTA_TAG}
                  </Text>
                  <Text style={styles.creditsUpdateId} testID="credits-update-id">
                    {Updates.updateId ? `update ${Updates.updateId.slice(0, 8)}` : 'embedded build'}
                  </Text>
                  <TouchableOpacity
                    testID="credits-back"
                    style={styles.menuCloseBtn}
                    onPress={() => setCreditsOpen(false)}
                  >
                    <Text style={styles.menuCloseText}>BACK</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        </Modal>

        {/* Skin Picker (floating) */}
        <Modal visible={skinPickerOpen} transparent animationType="fade" onRequestClose={() => setSkinPickerOpen(false)}>
          <View style={styles.menuOverlay} testID="skin-picker-modal">
            <View style={styles.menuPanel}>
              <Text style={styles.menuTitle}>SKINS</Text>

              {CATALOG_SKINS.map((catalogSkin) => {
                const unlocked = isUnlocked(monetization.entitlements, catalogSkin);
                const isActive = currentSkin === catalogSkin.id;
                return (
                  <TouchableOpacity
                    key={catalogSkin.id}
                    testID={`skin-option-${catalogSkin.id}`}
                    accessibilityState={{ selected: isActive, disabled: !unlocked }}
                    style={[styles.menuRow, isActive && styles.menuRowActive, !unlocked && styles.menuRowLocked]}
                    onPress={() => {
                      if (!unlocked) return; // TODO: route to IAP purchase flow
                      setCurrentSkin(catalogSkin.id as keyof typeof SKIN_CONFIG);
                      setSkinPickerOpen(false);
                    }}
                  >
                    <Text style={[styles.menuLabel, !unlocked && styles.menuLabelLocked]}>
                      {catalogSkin.name}
                    </Text>
                    {unlocked ? (
                      <View style={[styles.radio, isActive && styles.radioOn]}>
                        {isActive && <View style={styles.radioDot} />}
                      </View>
                    ) : (
                      <View testID={`skin-lock-${catalogSkin.id}`}>
                        <Lock size={18} color="#64748B" />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                testID="skin-picker-close"
                style={styles.menuCloseBtn}
                onPress={() => setSkinPickerOpen(false)}
              >
                <Text style={styles.menuCloseText}>CLOSE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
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
  // Overlay is just the dimmed/blurred backdrop. The draggable card handles
  // its own initial Y offset via INITIAL_MODAL_Y, so we anchor at top-left
  // and let the card transform itself into position.
  modalOverlay: { flex: 1, alignItems: 'center', zIndex: 50 },
  modalContent: { backgroundColor: 'rgba(30, 41, 59, 0.92)', width: '88%', paddingHorizontal: 22, paddingBottom: 22, paddingTop: 4, borderRadius: 20, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  dragHandle: { width: '100%', paddingVertical: 10, alignItems: 'center' },
  dragHandleBar: { width: 44, height: 5, borderRadius: 3, backgroundColor: '#475569' },
  modalHud: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  modalHudPill: { backgroundColor: 'rgba(15, 23, 42, 0.8)', color: '#94A3B8', fontSize: 11, fontWeight: '700', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, letterSpacing: 0.5 },
  modalTitle: { color: '#F8FAFC', fontSize: 18, fontWeight: '800', marginBottom: 6 },
  modalSub: { color: '#94A3B8', fontSize: 12, textAlign: 'center', marginBottom: 14 },
  input: { backgroundColor: '#0F172A', width: '100%', padding: 16, borderRadius: 12, color: '#F8FAFC', textAlign: 'center', fontSize: 18, fontWeight: '700', marginBottom: 20 },
  submitButton: { backgroundColor: '#6366F1', width: '100%', padding: 16, borderRadius: 12, alignItems: 'center' },
  submitButtonText: { color: '#FFF', fontWeight: '800' },
  controls: { padding: 20, flexDirection: 'row', gap: 12, zIndex: 10 },
  iconButton: { backgroundColor: 'rgba(30, 41, 59, 0.8)', width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', zIndex: 30 },
  boostButton: { backgroundColor: 'rgba(30, 41, 59, 0.8)', width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', zIndex: 30 },
  spacer: { flex: 1 },
  splashRoot: { justifyContent: 'center', alignItems: 'center', padding: 40 },
  splashTitle: { color: '#F8FAFC', fontSize: 42, fontWeight: '900', letterSpacing: 1, marginBottom: 12, textAlign: 'center' },
  splashSub: { color: 'rgba(248, 250, 252, 0.7)', fontSize: 14, fontWeight: '600', textAlign: 'center', marginBottom: 48, paddingHorizontal: 20 },
  startButton: { flexDirection: 'row', backgroundColor: '#6366F1', paddingVertical: 18, paddingHorizontal: 36, borderRadius: 32, alignItems: 'center', gap: 12 },
  startButtonText: { color: '#FFF', fontWeight: '900', fontSize: 16, letterSpacing: 1 },
  menuOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(2, 6, 23, 0.85)', zIndex: 100 },
  menuPanel: { backgroundColor: '#1E293B', width: '85%', maxWidth: 360, padding: 24, borderRadius: 24, borderWidth: 1, borderColor: '#334155' },
  menuTitle: { color: '#F8FAFC', fontSize: 14, fontWeight: '900', letterSpacing: 2, textAlign: 'center', marginBottom: 18 },
  menuRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(15, 23, 42, 0.6)', marginBottom: 10 },
  menuRowActive: { borderWidth: 1, borderColor: '#6366F1' },
  menuRowLocked: { opacity: 0.55 },
  menuLabelLocked: { color: '#94A3B8' },
  menuRowDanger: { backgroundColor: 'rgba(239, 68, 68, 0.08)', borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)' },
  menuLabel: { color: '#F8FAFC', fontSize: 15, fontWeight: '700' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#475569', justifyContent: 'center', alignItems: 'center' },
  radioOn: { borderColor: '#6366F1' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#6366F1' },
  menuCloseBtn: { marginTop: 14, paddingVertical: 12, borderRadius: 12, backgroundColor: '#6366F1', alignItems: 'center' },
  menuCloseText: { color: '#FFF', fontWeight: '900', fontSize: 13, letterSpacing: 2 },
  creditsBody: { color: '#F8FAFC', fontSize: 22, fontWeight: '900', textAlign: 'center', marginTop: 12 },
  creditsBy: { color: '#22D3EE', fontSize: 16, fontWeight: '700', textAlign: 'center', marginTop: 6 },
  creditsCopy: { color: '#94A3B8', fontSize: 11, textAlign: 'center', marginTop: 16, marginBottom: 8 },
  creditsVersion: { color: '#94A3B8', fontSize: 11, textAlign: 'center', marginTop: 2, fontVariant: ['tabular-nums'] },
  creditsUpdateId: { color: '#64748B', fontSize: 10, textAlign: 'center', marginTop: 2, marginBottom: 8, fontVariant: ['tabular-nums'] }
});
