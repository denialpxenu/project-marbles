import React, { useEffect, useState, useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Dimensions, SafeAreaView, ImageBackground } from 'react-native';
import Matter from 'matter-js';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { createPhysicsEngine, spawnMarble } from '../physics/Engine';
import { logTap } from '../lib/supabase';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { Zap, Users, Palette } from 'lucide-react-native';

const { width, height } = Dimensions.get('window');

const SKIN_CONFIG = {
  granite: {
    name: 'Classic Granite',
    bg: require('../../assets/textures/granite.jpg'),
    bowlColor: 'rgba(255, 255, 255, 0.15)',
    marbleBase: '#6366F1',
    boostColor: '#F59E0B',
  },
  obsidian: {
    name: 'Deep Obsidian',
    bg: null, // Fallback to color
    bgColor: '#020617',
    bowlColor: 'rgba(99, 102, 241, 0.1)',
    marbleBase: '#10B981',
    boostColor: '#EC4899',
  }
};

export default function OnyxMarbles() {
  const [engineObj, setEngineObj] = useState<any>(null);
  const [marbles, setMarbles] = useState<any[]>([]);
  const [isBoostActive, setIsBoostActive] = useState(false);
  const [currentSkin, setCurrentSkin] = useState<keyof typeof SKIN_CONFIG>('granite');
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

  const toggleBoost = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsBoostActive(!isBoostActive);
  };

  const nextSkin = () => {
    const skins = Object.keys(SKIN_CONFIG) as (keyof typeof SKIN_CONFIG)[];
    const currentIndex = skins.indexOf(currentSkin);
    setCurrentSkin(skins[(currentIndex + 1) % skins.length]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const skin = SKIN_CONFIG[currentSkin];

  return (
    <SafeAreaView style={styles.container}>
      <ImageBackground 
        source={skin.bg} 
        style={[styles.background, { backgroundColor: skin.bgColor || '#0F172A' }]}
        resizeMode="cover"
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>ONYX MARBLES</Text>
            <Text style={styles.skinSub}>{skin.name}</Text>
          </View>
          <View style={styles.onlineStatus}>
            <Users size={14} color="#10B981" />
            <Text style={styles.onlineText}>{onlineCount}</Text>
          </View>
        </View>

        <TouchableOpacity 
          activeOpacity={1} 
          style={styles.gameArea} 
          onPress={handlePress}
        >
          {/* The Bowl Visual */}
          <View style={[styles.bowlVisual, { 
            top: height * 0.6 - width * 0.4,
            left: width * 0.1,
            width: width * 0.8,
            height: width * 0.8,
            backgroundColor: skin.bowlColor,
          }]}>
            <BlurView intensity={20} style={styles.glass} />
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

        <View style={styles.controls}>
          <TouchableOpacity style={styles.iconButton} onPress={nextSkin}>
            <Palette size={24} color="#F8FAFC" />
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.boostButton, isBoostActive && { backgroundColor: skin.boostColor }]} 
            onPress={toggleBoost}
          >
            <Zap size={20} color={isBoostActive ? "#000" : skin.boostColor} />
            <Text style={[styles.boostText, { color: isBoostActive ? "#000" : skin.boostColor }]}>
              {isBoostActive ? "BOOST ACTIVE" : "AD BOOST"}
            </Text>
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
  title: { color: '#F8FAFC', fontSize: 20, fontWeight: '900', letterSpacing: 2 },
  skinSub: { color: 'rgba(248, 250, 252, 0.6)', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  onlineStatus: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(30, 41, 59, 0.8)', padding: 6, paddingHorizontal: 12, borderRadius: 20 },
  onlineText: { color: '#10B981', marginLeft: 4, fontWeight: '800', fontSize: 12 },
  gameArea: { flex: 1 },
  bowlVisual: { position: 'absolute', borderRadius: 200, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  glass: { flex: 1 },
  marble: { position: 'absolute', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.3)' },
  controls: { padding: 20, flexDirection: 'row', gap: 12 },
  iconButton: { backgroundColor: 'rgba(30, 41, 59, 0.8)', width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  boostButton: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(30, 41, 59, 0.8)', padding: 16, borderRadius: 28, justifyContent: 'center', alignItems: 'center', borderSize: 1, borderColor: 'rgba(255,255,255,0.1)' },
  boostText: { fontWeight: '800', marginLeft: 8, fontSize: 14 }
});
