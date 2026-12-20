import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

const PHONE_TO_SERVER_SVG = `<svg width="132" height="64" viewBox="0 0 132 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="6" y="4" width="32" height="56" rx="7" stroke="#18181B" stroke-width="2.2"/>
  <line x1="16" y1="10" x2="28" y2="10" stroke="#18181B" stroke-width="2" stroke-linecap="round"/>
  <line x1="38" y1="32" x2="54" y2="32" stroke="#18181B" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round"/>
  <circle cx="64" cy="32" r="9" fill="#18181B"/>
  <path d="M60 32.2L62.8 35L68.2 29.4" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="74" y1="32" x2="86" y2="32" stroke="#18181B" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round"/>
  <rect x="86" y="10" width="40" height="19" rx="6" stroke="#18181B" stroke-width="2.2"/>
  <circle cx="96" cy="19.5" r="1.8" fill="#18181B"/>
  <line x1="103" y1="19.5" x2="118" y2="19.5" stroke="#18181B" stroke-width="2" stroke-linecap="round"/>
  <rect x="86" y="35" width="40" height="19" rx="6" stroke="#18181B" stroke-width="2.2"/>
  <circle cx="96" cy="44.5" r="1.8" fill="#18181B"/>
  <line x1="103" y1="44.5" x2="118" y2="44.5" stroke="#18181B" stroke-width="2" stroke-linecap="round"/>
</svg>`;

export interface AddServerPopupProps {
  visible: boolean;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    host: string;
    port: number;
    username: string;
    password: string;
  }) => void;
}

export function AddServerPopup({
  visible,
  loading = false,
  error,
  onClose,
  onSubmit,
}: AddServerPopupProps) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<'host' | 'password'>('host');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('22');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleClose = () => {
    setStep('host');
    setPassword('');
    onClose();
  };

  const handlePrimary = () => {
    if (step === 'host') {
      if (!host.trim() || !username.trim()) return;
      setStep('password');
      return;
    }
    onSubmit({
      host: host.trim(),
      port: Number(port) || 22,
      username: username.trim(),
      password,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
      accessibilityViewIsModal
    >
      <KeyboardAvoidingView
        style={[
          styles.backdrop,
          { paddingBottom: Math.max(insets.bottom + 10, 18), paddingTop: insets.top + 12 },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.iconWrap}>
            <SvgXml xml={PHONE_TO_SERVER_SVG} width={132} height={64} />
          </View>

          <Text style={styles.title}>
            {step === 'host' ? 'Add a server' : 'Enter password'}
          </Text>
          <Text style={styles.subtitle}>
            {step === 'host'
              ? 'Connect over SSH to start a session'
              : `${username.trim()}@${host.trim()}:${port || '22'}`}
          </Text>

          {step === 'host' ? (
            <>
              <View style={styles.row}>
                <TextInput
                  style={[styles.input, styles.hostInput]}
                  placeholder="Host or IP"
                  placeholderTextColor="#9CA3AF"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={host}
                  onChangeText={setHost}
                />
                <TextInput
                  style={[styles.input, styles.portInput]}
                  placeholder="22"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  value={port}
                  onChangeText={setPort}
                />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Username"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                autoCorrect={false}
                value={username}
                onChangeText={setUsername}
              />
            </>
          ) : (
            <TextInput
              style={styles.input}
              placeholder="SSH password"
              placeholderTextColor="#9CA3AF"
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              value={password}
              onChangeText={setPassword}
            />
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.btnDisabled]}
            onPress={handlePrimary}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryText}>
                {step === 'host' ? 'Add server' : 'Connect'}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={step === 'host' ? handleClose : () => setStep('host')}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel={step === 'host' ? 'Cancel adding server' : 'Back to host step'}
          >
            <Text style={styles.cancelText}>
              {step === 'host' ? 'Cancel' : 'Back'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.28)',
    justifyContent: 'flex-end',
    paddingHorizontal: 14,
    paddingBottom: 18,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.08)',
    paddingHorizontal: 22,
    paddingTop: 28,
    paddingBottom: 20,
    alignItems: 'stretch',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 10,
  },
  iconWrap: {
    alignItems: 'center',
    marginBottom: 18,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111111',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#71717A',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 22,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  input: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#F3F3F5',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#111111',
    marginBottom: 12,
  },
  hostInput: {
    flex: 1,
    marginBottom: 0,
  },
  portInput: {
    width: 78,
    textAlign: 'center',
    marginBottom: 0,
  },
  error: {
    color: '#C62828',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 10,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: '#111111',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: {
    color: '#71717A',
    fontSize: 15,
    fontWeight: '500',
  },
});
