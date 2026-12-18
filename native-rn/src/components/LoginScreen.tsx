import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import * as Haptics from '../native/haptics';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'react-native';

const GRAIN_ASSET = require('../../assets/login-grain.png') as number;

export type LoginContinueSource = 'apple' | 'email';

interface LoginScreenProps {
  /** Both buttons enter the existing guest onboarding flow. */
  onContinue: (source: LoginContinueSource) => void;
}

const APPLE_PATH =
  'M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701';

/** Arlen arch mark: one dome split down the middle, pale left, deep blue right. */
function ArlenMark({ size = 48 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 54 54" accessibilityLabel="Arlen logo">
      <Defs>
        <SvgLinearGradient id="arlenMarkLeft" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7FB0EC" />
          <Stop offset="1" stopColor="#C9E4FC" />
        </SvgLinearGradient>
        <SvgLinearGradient id="arlenMarkRight" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#2E5FE8" />
          <Stop offset="1" stopColor="#17379F" />
        </SvgLinearGradient>
      </Defs>
      <Path d="M4 54 L4 27 A23 23 0 0 1 27 4 L27 54 Z" fill="url(#arlenMarkLeft)" />
      <Path d="M27 54 L27 4 A23 23 0 0 1 50 27 L50 54 Z" fill="url(#arlenMarkRight)" />
    </Svg>
  );
}

function AppleLogo({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={APPLE_PATH} fill="#FFFFFF" />
    </Svg>
  );
}

/**
 * First-run login screen: sky-gradient hero with the Arlen mark, then black
 * Continue with Apple / Continue with email pills over the terms footer.
 */
export function LoginScreen({ onContinue }: LoginScreenProps) {
  const insets = useSafeAreaInsets();

  const handlePress = (source: LoginContinueSource) => {
    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onContinue(source);
  };

  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        <LinearGradient
          colors={['#8CA3C0', '#A9BFD8', '#C9D8E6', '#E7EFF5', '#F3F7FA']}
          locations={[0, 0.35, 0.62, 0.85, 1]}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)', 'rgba(84,105,135,0.10)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
        <Image
          source={GRAIN_ASSET}
          style={[StyleSheet.absoluteFill, styles.grain]}
          contentFit="fill"
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <View style={styles.heroCenter}>
          <ArlenMark />
          <Text style={styles.wordmark}>Arlen</Text>
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16, paddingTop: 28 }]}>
        <Pressable
          onPress={() => handlePress('apple')}
          style={styles.button}
          accessibilityRole="button"
          accessibilityLabel="Continue with Apple"
        >
          <AppleLogo />
          <Text style={styles.buttonText}>Continue with Apple</Text>
        </Pressable>
        <Pressable
          onPress={() => handlePress('email')}
          style={[styles.button, styles.buttonGap]}
          accessibilityRole="button"
          accessibilityLabel="Continue with email"
        >
          <Text style={styles.buttonText}>Continue with email</Text>
        </Pressable>
        <View style={styles.spacer} />
        <Text style={styles.footer}>
          Arlen is AI. By using it, you agree to our{' '}
          <Text style={styles.footerLink}>Terms &amp; Privacy Policy</Text>.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 41,
    backgroundColor: '#FFFFFF',
  },
  hero: {
    height: '62.5%',
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  grain: {
    opacity: 0.55,
  },
  heroCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 44,
  },
  wordmark: {
    marginLeft: 12,
    fontSize: 42,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  bottom: {
    flex: 1,
    paddingHorizontal: 36,
  },
  spacer: {
    flex: 1,
  },
  button: {
    height: 56,
    borderRadius: 999,
    borderCurve: 'continuous',
    backgroundColor: '#000000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  buttonGap: {
    marginTop: 14,
  },
  buttonText: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  footer: {
    marginHorizontal: -12,
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 19,
    color: '#6E6E73',
  },
  footerLink: {
    fontWeight: '700',
    color: '#3A3A3C',
    textDecorationLine: 'underline',
  },
});
