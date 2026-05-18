import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Dimensions, SafeAreaView } from 'react-native';
import Matter from 'matter-js';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { createPhysicsEngine, spawnMarble } from '../physics/Engine';
import { logTap } from '../lib/supabase';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { Zap, Trophy, Users } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

export default function OnyxMarbles() {
  const [engineObj, setEngineObj] = useState<any>(null);
  const [marbles, setMarbles] = useState<any[]>([]);
  const [isBoostActive, setIsBoostActive] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  
  const requestRef = useRef<number>();

  useEffect(() => {
    const setup = createPhysicsEngine();
    setEngineObj(setup);

    const update = () => {
      Matter.Engine.update(setup.engine, 1000 / 60);
      setMarbles([...setup.world.bodies.filter(b => b.label === 'marble')]);
      requestRef.current = requestAnimationFrame(update);
    };
    
    requestRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(requestRef.current!);
  }, []);

  const handlePress = (evt: any) => {
    const { locationX, locationY } = evt.nativeEvent;
    
    // 1. Silent Tap Map Logging
    logTap(locationX, locationY);
    
    // 2. Physics Spawn
    if (engineObj) {
      spawnMarble(engineObj.world, locationX, locationY, isBoostActive);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  const toggleBoost = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsBoostActive(!isBoostActive);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>ONYX MARBLES</Text>
        <View style={styles.onlineStatus}>
          <Users size={16} color="#10B981" />
          <Text style={styles.onlineText}>{onlineCount} Active</Text>
        </View>
      </View>

      <TouchableOpacity 
        activeOpacity={1} 
        style={styles.gameArea} 
        onPress={handlePress}
      >
        {/* The Bowl Visual (Blurred/Refractive) */}
        <View style={[styles.bowlVisual, { 
          top: height * 0.6 - width * 0.4,
          left: width * 0.1,
          width: width * 0.8,
          height: width * 0.8,
        }]}>
          <BlurView intensity={30} style={styles.glass} />
        </View>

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
                transform: [{ rotate: `${m.angle}rad` }]
              }
            ]}
          />
        ))}
      </TouchableOpacity>

      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.boostButton, isBoostActive && styles.boostActive]} 
          onPress={toggleBoost}
        >
          <Zap size={24} color={isBoostActive ? "#000" : "#F59E0B"} />
          <Text style={[styles.boostText, isBoostActive && styles.boostActiveText]}>
            {isBoostActive ? "BOOST ACTIVE" : "AD BOOST"}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  header: { padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#F8FAFC', fontSize: 24, fontWeight: '900', letterSpacing: 2 },
  onlineStatus: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E293B', padding: 8, borderRadius: 20 },
  onlineText: { color: '#10B981', marginLeft: 6, fontWeight: '700', fontSize: 12 },
  gameArea: { flex: 1, position: 'relative' },
  bowlVisual: { position: 'absolute', borderRadius: 200, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.1)' },
  glass: { flex: 1 },
  marble: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  footer: { padding: 20, alignItems: 'center' },
  boostButton: { flexDirection: 'row', backgroundColor: '#1E293B', padding: 16, borderRadius: 16, width: '100%', justifyContent: 'center', alignItems: 'center', borderSize: 1, borderColor: '#F59E0B' },
  boostActive: { backgroundColor: '#F59E0B' },
  boostText: { color: '#F59E0B', fontWeight: '800', marginLeft: 10, fontSize: 16 },
  boostActiveText: { color: '#000' }
});
