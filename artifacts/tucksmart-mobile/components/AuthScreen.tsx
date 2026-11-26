import { useSignIn, useSignUp } from '@clerk/expo';
import { useColors } from '@/hooks/useColors';
import { AppButton, Card, Field, Screen } from '@/components/PosUi';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const tucksmartIcon = require('@/assets/images/icon.png');

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'errors' in error) {
    const errors = (error as { errors?: Array<{ longMessage?: string; message?: string }> }).errors;
    if (errors?.[0]?.longMessage) return errors[0].longMessage;
    if (errors?.[0]?.message) return errors[0].message;
  }
  return error instanceof Error ? error.message : 'Please check your details and try again.';
}

export function AuthScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signIn, setActive: setActiveSignIn, isLoaded: signInLoaded } = useSignIn();
  const { signUp, setActive: setActiveSignUp, isLoaded: signUpLoaded } = useSignUp();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [verification, setVerification] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      if (mode === 'sign-in') {
        if (!signInLoaded) return;
        const result = await signIn.create({
          identifier: email.trim(),
          password,
        });
        if (result.status === 'complete') {
          await setActiveSignIn({ session: result.createdSessionId });
        } else {
          setError('Your account needs another verification step. Try again or contact support.');
        }
        return;
      }

      if (!signUpLoaded) return;
      if (verification) {
        const result = await signUp.attemptEmailAddressVerification({ code: code.trim() });
        if (result.status === 'complete') {
          await setActiveSignUp({ session: result.createdSessionId });
        } else {
          setError('That verification code was not accepted. Check the email and try again.');
        }
        return;
      }

      const result = await signUp.create({
        emailAddress: email.trim(),
        password,
        firstName: name.trim(),
      });
      if (result.status === 'complete') {
        await setActiveSignUp({ session: result.createdSessionId });
      } else {
        await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
        setVerification(true);
      }
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (nextMode: 'sign-in' | 'sign-up') => {
    setMode(nextMode);
    setVerification(false);
    setError('');
  };

  return (
    <Screen scroll={false} contentStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 18 }}>
      <KeyboardAwareScrollViewCompat
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        bottomOffset={72}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Image source={tucksmartIcon} style={styles.logo} accessibilityLabel="TuckSmart" />
          <Text style={[styles.brandName, { color: colors.foreground }]}>TuckSmart</Text>
          <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
            Your shop, ready at the counter.
          </Text>
        </View>

        <Card style={styles.formCard}>
          <View style={styles.heading}>
            <Text style={[styles.headingTitle, { color: colors.foreground }]}>
              {verification
                ? 'Check your inbox'
                : mode === 'sign-in'
                  ? 'Welcome back'
                  : 'Create your shop account'}
            </Text>
            <Text style={[styles.headingDetail, { color: colors.mutedForeground }]}>
              {verification
                ? `Enter the verification code sent to ${email}.`
                : mode === 'sign-in'
                  ? 'Sign in to see your shop across devices.'
                  : 'Use your email and password to get started.'}
            </Text>
          </View>

          {!verification && mode === 'sign-up' ? (
            <Field
              label="Your name"
              value={name}
              onChangeText={(value) => { setName(value); setError(''); }}
              placeholder="Full name"
              autoCapitalize="words"
              autoComplete="name"
              returnKeyType="next"
              testID="auth-name"
            />
          ) : null}
          {verification ? (
            <Field
              label="Email verification code"
              value={code}
              onChangeText={(value) => { setCode(value); setError(''); }}
              placeholder="Enter the code"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              returnKeyType="done"
              testID="auth-code"
            />
          ) : (
            <>
              <Field
                label="Email address"
                value={email}
                onChangeText={(value) => { setEmail(value); setError(''); }}
                placeholder="you@example.com"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                returnKeyType="next"
                testID="auth-email"
              />
              <Field
                label="Password"
                value={password}
                onChangeText={(value) => { setPassword(value); setError(''); }}
                placeholder="At least 8 characters"
                secureTextEntry
                autoCapitalize="none"
                autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                textContentType={mode === 'sign-in' ? 'password' : 'newPassword'}
                returnKeyType="go"
                onSubmitEditing={submit}
                testID="auth-password"
              />
            </>
          )}

          {error ? (
            <Text accessibilityRole="alert" style={[styles.error, { color: colors.destructive }]}>
              {error}
            </Text>
          ) : null}
          <AppButton
            label={busy ? 'Please wait…' : verification ? 'Verify email' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
            icon={verification ? 'mail' : 'arrow-right'}
            onPress={() => void submit()}
            disabled={busy || (mode === 'sign-in' ? !signInLoaded : !signUpLoaded)}
            testID="auth-submit"
          />
          {verification ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => { setVerification(false); setError(''); }}
              style={styles.textButton}
            >
              <Text style={[styles.switchText, { color: colors.primary }]}>Change email or password</Text>
            </Pressable>
          ) : (
            <View style={styles.switchRow}>
              <Text style={[styles.switchPrompt, { color: colors.mutedForeground }]}>
                {mode === 'sign-in' ? 'New to TuckSmart?' : 'Already have an account?'}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => switchMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')}
                testID="auth-switch-mode"
              >
                <Text style={[styles.switchText, { color: colors.primary }]}>
                  {mode === 'sign-in' ? 'Create account' : 'Sign in'}
                </Text>
              </Pressable>
            </View>
          )}
        </Card>
        <Text style={[styles.footnote, { color: colors.mutedForeground }]}>
          Your shop data stays on this phone when you’re offline and syncs when you reconnect.
        </Text>
      </KeyboardAwareScrollViewCompat>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', gap: 27, paddingBottom: 30 },
  brand: { alignItems: 'center', gap: 7 },
  logo: { width: 76, height: 76, borderRadius: 23 },
  brandName: { fontFamily: 'DMSans_700Bold', fontSize: 28, letterSpacing: -0.8 },
  tagline: { fontFamily: 'DMSans_500Medium', fontSize: 13 },
  formCard: { padding: 20, gap: 17 },
  heading: { gap: 5, marginBottom: 3 },
  headingTitle: { fontFamily: 'DMSans_700Bold', fontSize: 22, letterSpacing: -0.4 },
  headingDetail: { fontFamily: 'DMSans_400Regular', fontSize: 13, lineHeight: 19 },
  error: { fontFamily: 'DMSans_500Medium', fontSize: 12, lineHeight: 18 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, flexWrap: 'wrap' },
  switchPrompt: { fontFamily: 'DMSans_400Regular', fontSize: 13 },
  switchText: { fontFamily: 'DMSans_700Bold', fontSize: 13, padding: 3 },
  textButton: { alignItems: 'center' },
  footnote: { fontFamily: 'DMSans_400Regular', textAlign: 'center', fontSize: 12, lineHeight: 18, paddingHorizontal: 12 },
});
