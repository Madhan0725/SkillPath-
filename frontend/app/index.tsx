import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { getSession } from '../src/utils/storage';
import { colors, typography } from '../src/theme/darkTheme';

const { width, height } = Dimensions.get('window');

export default function SplashScreen() {
  const logoScale = useSharedValue(0.8);
  const logoOpacity = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const subtitleOpacity = useSharedValue(0);
  const glowOpacity = useSharedValue(0.3);

  const logoAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
    opacity: logoOpacity.value,
  }));

  const titleAnimStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
  }));

  const subtitleAnimStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  useEffect(() => {
    // Entrance animations
    logoScale.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.back(1.5)) });
    logoOpacity.value = withTiming(1, { duration: 600 });

    setTimeout(() => {
      titleOpacity.value = withTiming(1, { duration: 500 });
    }, 400);

    setTimeout(() => {
      subtitleOpacity.value = withTiming(1, { duration: 500 });
      glowOpacity.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 1200 }),
          withTiming(0.2, { duration: 1200 }),
        ),
        -1,
        false,
      );
    }, 700);

    // Check session and navigate
    setTimeout(async () => {
      try {
        const session = await getSession();
        if (session) {
          const role = session.role;
          if (role === 'admin') router.replace('/(admin)/dashboard');
          else if (role === 'mentor') router.replace('/(mentor)/dashboard');
          else router.replace('/(user)/dashboard');
        } else {
          router.replace('/(auth)/login');
        }
      } catch {
        router.replace('/(auth)/login');
      }
    }, 2200);
  }, []);

  return (
    <View style={styles.container}>
      {/* Background glow */}
      <Animated.View style={[styles.glow, glowStyle]} />

      {/* Logo */}
      <Animated.View style={[styles.logoContainer, logoAnimStyle]}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoEmoji}>⚡</Text>
        </View>
      </Animated.View>

      {/* Title */}
      <Animated.View style={titleAnimStyle}>
        <Text style={styles.title}>SkillPath</Text>
      </Animated.View>

      {/* Subtitle */}
      <Animated.View style={subtitleAnimStyle}>
        <Text style={styles.subtitle}>Your AI-powered learning companion</Text>
      </Animated.View>

      {/* Spinner */}
      <View style={styles.spinnerContainer}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: width * 0.4,
    backgroundColor: colors.primary,
    top: height * 0.3 - width * 0.4,
  },
  logoContainer: {
    marginBottom: 24,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
    elevation: 10,
  },
  logoEmoji: {
    fontSize: 48,
  },
  title: {
    ...typography.h1,
    fontSize: 34,
    color: colors.text,
    letterSpacing: 1,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.bodySecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  spinnerContainer: {
    position: 'absolute',
    bottom: 60,
  },
});
