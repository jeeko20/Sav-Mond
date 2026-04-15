import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [language, setLanguage] = useState('fr');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const languages = [
    { code: 'ht', label: 'Kreyol' },
    { code: 'fr', label: 'Francais' },
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Espanol' },
  ];

  async function handleRegister() {
    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('Tanpri ranpli tout chan yo');
      return;
    }
    if (password.length < 6) {
      setError('Modpas dwe gen omwen 6 karaktè');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password, language);
      router.replace('/(tabs)/home');
    } catch (e: any) {
      setError(e.message || 'Erè enskripsyon');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Ionicons name="earth" size={40} color={Colors.primary} />
            <Text style={styles.title}>Kreye Kont</Text>
            <Text style={styles.subtitle}>Rejwenn kominote SaveMond la</Text>
          </View>

          {error ? (
            <View style={styles.errorContainer}>
              <Ionicons name="alert-circle" size={18} color={Colors.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <View style={styles.inputContainer}>
              <Ionicons name="person-outline" size={20} color={Colors.textSecondary} style={styles.inputIcon} />
              <TextInput
                testID="register-name-input"
                style={styles.input}
                placeholder="Non"
                placeholderTextColor={Colors.textSecondary}
                value={name}
                onChangeText={setName}
              />
            </View>

            <View style={styles.inputContainer}>
              <Ionicons name="mail-outline" size={20} color={Colors.textSecondary} style={styles.inputIcon} />
              <TextInput
                testID="register-email-input"
                style={styles.input}
                placeholder="Imel"
                placeholderTextColor={Colors.textSecondary}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={20} color={Colors.textSecondary} style={styles.inputIcon} />
              <TextInput
                testID="register-password-input"
                style={styles.input}
                placeholder="Modpas"
                placeholderTextColor={Colors.textSecondary}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
                <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.langLabel}>Lang prefere</Text>
            <View style={styles.langRow}>
              {languages.map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  testID={`lang-${lang.code}-btn`}
                  style={[styles.langPill, language === lang.code && styles.langPillActive]}
                  onPress={() => setLanguage(lang.code)}
                >
                  <Text style={[styles.langPillText, language === lang.code && styles.langPillTextActive]}>
                    {lang.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              testID="register-submit-btn"
              style={[styles.submitButton, loading && styles.submitButtonDisabled]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>Enskri</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Ou gen yon kont deja?</Text>
            <TouchableOpacity testID="go-to-login-btn" onPress={() => router.push('/(auth)/login')}>
              <Text style={styles.footerLink}> Konekte</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: 32 },
  title: { fontSize: 30, fontWeight: '800', color: Colors.primary, marginTop: 8 },
  subtitle: { fontSize: 15, color: Colors.textSecondary, marginTop: 4 },
  errorContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEE2E2',
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, marginBottom: 16, gap: 8
  },
  errorText: { color: Colors.error, fontSize: 14, flex: 1 },
  form: { gap: 14 },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    borderRadius: 14, borderWidth: 1.5, borderColor: Colors.border, paddingHorizontal: 16
  },
  inputIcon: { marginRight: 12 },
  input: { flex: 1, paddingVertical: 16, fontSize: 16, color: Colors.textPrimary },
  eyeButton: { padding: 8 },
  langLabel: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary, marginTop: 4 },
  langRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  langPill: {
    paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20,
    borderWidth: 1.5, borderColor: Colors.border, backgroundColor: Colors.surface
  },
  langPillActive: { borderColor: Colors.primary, backgroundColor: '#FFF0E8' },
  langPillText: { fontSize: 14, color: Colors.textSecondary, fontWeight: '500' },
  langPillTextActive: { color: Colors.primary, fontWeight: '600' },
  submitButton: {
    backgroundColor: Colors.primary, paddingVertical: 18, borderRadius: 14,
    alignItems: 'center', marginTop: 8
  },
  submitButtonDisabled: { opacity: 0.7 },
  submitText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 24, marginBottom: 32 },
  footerText: { color: Colors.textSecondary, fontSize: 15 },
  footerLink: { color: Colors.primary, fontSize: 15, fontWeight: '600' },
});
