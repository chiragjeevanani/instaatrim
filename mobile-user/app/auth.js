// Port of web pages/AuthPage.jsx — phone → 4-digit OTP → profile (new users).
import React, { useState, useEffect, useRef } from 'react';
import { View, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { ArrowLeft, User, Mail, Calendar } from 'lucide-react-native';
import { useCustomer } from '../src/context/CustomerContext';
import { api } from '../src/shared/services/api';
import { storage, TOKEN_KEY } from '../src/shared/services/storage';
import { apiFetch } from '../src/shared/services/http';
import { requestPushToken } from '../src/shared/lib/soundNotification';
import { API_BASE } from '../src/config';
import { Screen } from '../src/components/ui/Screen';
import { Text, TextInput } from '../src/components/ui/Text';
import { Press } from '../src/components/ui/Press';
import { go, replace } from '../src/lib/nav';
import { brand, stone, red } from '../src/theme';

const GENDER_OPTIONS = ['female', 'male', 'other'];
const isValidDob = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime()) && new Date(v) <= new Date();

// After login: register this device's FCM token (web: requestFirebaseToken → save-fcm-token).
const registerPushToken = () => {
  requestPushToken()
    .then((t) => t && api.auth.saveFcmToken(t, 'android'))
    .catch(() => {});
};

export default function AuthScreen() {
  const params = useLocalSearchParams();
  const requested = typeof params.redirectTo === 'string' ? params.redirectTo : '';
  const afterLoginPath = requested.startsWith('/customer') && !requested.startsWith('/customer/auth') ? requested : '/customer';
  const { login } = useCustomer();

  // Web kept these in sessionStorage; here the screen's own state lives as long as the screen.
  const [step, setStep] = useState('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(60);
  const [isNewUser, setIsNewUser] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', email: '', gender: 'female', dob: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const otpRef = useRef(null);

  useEffect(() => {
    if (step !== 'otp' || countdown <= 0) return undefined;
    const t = setInterval(() => setCountdown((p) => p - 1), 1000);
    return () => clearInterval(t);
  }, [step, countdown]);

  const finish = async (name) => {
    await login(phoneNumber, name);
    registerPushToken();
    replace(afterLoginPath);
  };

  const handlePhoneChange = (val) => {
    const cleaned = val.replace(/[^0-9]/g, '');
    if (cleaned.length <= 10) {
      setPhoneNumber(cleaned);
      setError('');
    }
  };

  const handleContinue = async () => {
    if (phoneNumber.length !== 10) return;
    setIsLoading(true);
    setError('');
    try {
      const data = await api.auth.sendOtp(phoneNumber);
      setIsNewUser(data.isNewUser || false);
      setStep('otp');
      setOtp('');
      setCountdown(60);
      setTimeout(() => otpRef.current?.focus(), 150);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (code) => {
    if (code.length < 4) return;
    setIsLoading(true);
    setError('');
    try {
      const data = await api.auth.verifyOtp(phoneNumber, code);
      if (data.token) {
        storage.setItem(TOKEN_KEY, data.token);
        storage.setItem('instaatrim_customer', JSON.stringify(data.customer));
      }
      if (data.isNewUser || !data.customer?.name || data.customer?.name === 'Customer') {
        setIsNewUser(true);
        setStep('profile');
      } else {
        await finish(data.customer?.name || 'Customer');
      }
    } catch (err) {
      setError(err.message || 'Invalid OTP. Please try again.');
      setOtp('');
      setTimeout(() => otpRef.current?.focus(), 100);
    } finally {
      setIsLoading(false);
    }
  };

  const onOtpChange = (v) => {
    const clean = v.replace(/[^0-9]/g, '').slice(0, 4);
    setOtp(clean);
    setError('');
    if (clean.length === 4) setTimeout(() => handleVerifyOtp(clean), 300);
  };

  const handleResendOtp = async () => {
    if (countdown > 0) return;
    setOtp('');
    setError('');
    await handleContinue();
  };

  const handleSaveProfile = async () => {
    if (!profileForm.name.trim()) {
      setError('Please enter your full name');
      return;
    }
    if (profileForm.dob && !isValidDob(profileForm.dob)) {
      setError('Enter date of birth as YYYY-MM-DD');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const token = storage.getItem(TOKEN_KEY);
      const res = await apiFetch(`${API_BASE}/customers/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: profileForm.name.trim(),
          email: profileForm.email.trim() || undefined,
          gender: profileForm.gender,
          dob: profileForm.dob || undefined
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not save profile');
      storage.setItem('instaatrim_customer', JSON.stringify(data.customer));
      await finish(data.customer?.name || profileForm.name);
    } catch (err) {
      setError(err.message || 'Could not save profile. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const goBackStep = () => {
    setError('');
    setOtp('');
    setStep(step === 'profile' ? 'otp' : 'phone');
  };

  const phoneOk = phoneNumber.length === 10 && !isLoading;
  const profileOk = !isLoading && profileForm.name.trim();

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 }}>
            {step !== 'phone' ? (
              <Press onPress={goBackStep} style={{ padding: 4 }} accessibilityLabel="Go Back">
                <ArrowLeft size={20} color={stone[700]} />
              </Press>
            ) : (
              <View />
            )}
            {step === 'phone' && (
              <Press onPress={() => replace('/customer')} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ color: brand.maroon, fontWeight: '700', letterSpacing: 0.3, fontSize: 12 }}>SKIP</Text>
              </Press>
            )}
          </View>

          <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 40 }}>
            <View style={{ marginBottom: 20, alignItems: 'center' }}>
              <Image source={require('../assets/images/logo.png')} style={{ height: 56, width: 192 }} contentFit="cover" accessibilityLabel="DrimStyle — Save Money Save Time" />
            </View>

            {step === 'phone' && (
              <View>
                <Text style={s.h2}>Welcome to DrimStyle</Text>
                <Text style={{ fontSize: 12, color: stone[500], marginBottom: 16 }}>Enter your mobile number to login or sign up</Text>
                <View style={[s.field, { marginBottom: 12 }]}>
                  <Text style={{ color: stone[800], fontWeight: '600', fontSize: 12, paddingRight: 10 }}>+91</Text>
                  <View style={{ height: 16, width: 1, backgroundColor: stone[300], marginRight: 10 }} />
                  <TextInput
                    autoComplete="tel-national"
                    textContentType="telephoneNumber"
                    keyboardType="number-pad"
                    maxLength={10}
                    value={phoneNumber}
                    onChangeText={handlePhoneChange}
                    placeholder="Mobile Number"
                    returnKeyType="done"
                    onSubmitEditing={handleContinue}
                    style={s.input}
                  />
                </View>
                {error ? <Text style={s.err}>{error}</Text> : null}
                <Press disabled={!phoneOk} onPress={handleContinue} scale={0.98} style={[s.btn, !phoneOk && s.btnOff]}>
                  {isLoading ? (
                    <>
                      <ActivityIndicator size="small" color={stone[500]} />
                      <Text style={[s.btnText, { color: stone[500] }]}>Sending OTP...</Text>
                    </>
                  ) : (
                    <Text style={[s.btnText, !phoneOk && { color: stone[500] }]}>Continue</Text>
                  )}
                </Press>
              </View>
            )}

            {step === 'otp' && (
              <View style={{ alignItems: 'center' }}>
                <Text style={[s.h2, { textAlign: 'center' }]}>{isNewUser ? 'Verify & Sign Up' : 'Enter OTP'}</Text>
                <Text style={{ fontSize: 12, color: stone[600], marginBottom: 16, textAlign: 'center', lineHeight: 18 }}>
                  {"We've sent a 4 digit code to "}<Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{phoneNumber}</Text>
                </Text>
                {/* One hidden input drives the 4 boxes: paste + SMS autofill work natively. */}
                <Press scale={1} onPress={() => otpRef.current?.focus()} style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }} accessibilityLabel="OTP">
                  {[0, 1, 2, 3].map((i) => (
                    <View key={i} style={[s.otpBox, error ? { borderColor: red[400] } : otp.length === i ? { borderColor: brand.maroon } : null]}>
                      <Text style={{ fontSize: 18, fontWeight: '700', color: stone[900] }}>{otp[i] || ''}</Text>
                    </View>
                  ))}
                </Press>
                <TextInput
                  ref={otpRef}
                  value={otp}
                  onChangeText={onOtpChange}
                  keyboardType="number-pad"
                  autoComplete="sms-otp"
                  textContentType="oneTimeCode"
                  maxLength={4}
                  editable={!isLoading}
                  autoFocus
                  style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
                />
                {error ? <Text style={[s.err, { textAlign: 'center' }]}>{error}</Text> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <ActivityIndicator size="small" color={isLoading ? stone[700] : stone[500]} />
                  <Text style={{ fontSize: 12, color: stone[700], fontWeight: '500' }}>{isLoading ? 'Verifying...' : 'Auto verifying OTP'}</Text>
                </View>
                <Text style={{ fontSize: 11, color: stone[400] }}>Kindly check if mobile number entered is correct</Text>
                <View style={{ marginTop: 24, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(214,211,209,0.5)', alignSelf: 'stretch', alignItems: 'center' }}>
                  {countdown === 0 ? (
                    <Press onPress={handleResendOtp} disabled={isLoading}>
                      <Text style={{ fontSize: 12, color: brand.maroon, fontWeight: '700' }}>Resend OTP</Text>
                    </Press>
                  ) : (
                    <Text style={{ fontSize: 12, color: stone[400] }}>
                      {"Didn't receive OTP? Resend in "}<Text style={{ fontSize: 12, fontWeight: '700', color: stone[600] }}>{countdown}s</Text>
                    </Text>
                  )}
                </View>
              </View>
            )}

            {step === 'profile' && (
              <View>
                <Text style={s.h2}>Complete Your Profile</Text>
                <Text style={{ fontSize: 12, color: stone[500], marginBottom: 20 }}>Tell us a bit about yourself to get started</Text>

                <Text style={s.label}>
                  Full Name <Text style={{ fontSize: 12, color: red[500] }}>*</Text>
                </Text>
                <View style={[s.field, { gap: 8, marginBottom: 12 }]}>
                  <User size={14} color={stone[400]} />
                  <TextInput
                    autoFocus
                    placeholder="Enter your full name"
                    value={profileForm.name}
                    onChangeText={(t) => {
                      setProfileForm((f) => ({ ...f, name: t }));
                      setError('');
                    }}
                    autoComplete="name"
                    style={s.input}
                  />
                </View>

                <Text style={s.label}>
                  Email Address <Text style={{ fontSize: 12, color: stone[400], fontWeight: '400' }}>(optional)</Text>
                </Text>
                <View style={[s.field, { gap: 8, marginBottom: 12 }]}>
                  <Mail size={14} color={stone[400]} />
                  <TextInput
                    placeholder="Enter your email"
                    value={profileForm.email}
                    onChangeText={(t) => setProfileForm((f) => ({ ...f, email: t }))}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    style={s.input}
                  />
                </View>

                <Text style={s.label}>Gender</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  {GENDER_OPTIONS.map((g) => {
                    const active = profileForm.gender === g;
                    return (
                      <Press
                        key={g}
                        onPress={() => setProfileForm((f) => ({ ...f, gender: g }))}
                        style={{ flex: 1, paddingVertical: 8, borderRadius: 12, borderWidth: 1, alignItems: 'center', borderColor: active ? brand.maroon : stone[300], backgroundColor: active ? 'rgba(136,19,55,0.1)' : 'rgba(255,255,255,0.8)' }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: '600', textTransform: 'capitalize', color: active ? brand.maroon : stone[600] }}>{g}</Text>
                      </Press>
                    );
                  })}
                </View>

                <Text style={s.label}>
                  Date of Birth <Text style={{ fontSize: 12, color: stone[400], fontWeight: '400' }}>(optional)</Text>
                </Text>
                <View style={[s.field, { gap: 8, marginBottom: 20 }]}>
                  <Calendar size={14} color={stone[400]} />
                  <TextInput
                    placeholder="YYYY-MM-DD"
                    value={profileForm.dob}
                    onChangeText={(t) => setProfileForm((f) => ({ ...f, dob: t.replace(/[^0-9-]/g, '').slice(0, 10) }))}
                    keyboardType="numbers-and-punctuation"
                    maxLength={10}
                    style={s.input}
                  />
                </View>

                {error ? <Text style={[s.err, { marginBottom: 12 }]}>{error}</Text> : null}

                <Press onPress={handleSaveProfile} disabled={!profileOk} scale={0.98} style={[s.btn, { marginTop: 0 }, !profileOk && s.btnOff]}>
                  {isLoading ? (
                    <>
                      <ActivityIndicator size="small" color={stone[500]} />
                      <Text style={[s.btnText, { color: stone[500] }]}>Saving...</Text>
                    </>
                  ) : (
                    <Text style={[s.btnText, !profileOk && { color: stone[500] }]}>Save & Continue</Text>
                  )}
                </Press>
                <Press onPress={() => finish('Customer')} style={{ marginTop: 12, alignItems: 'center', paddingVertical: 4 }}>
                  <Text style={{ fontSize: 12, color: stone[400] }}>Skip for now</Text>
                </Press>
              </View>
            )}
          </View>

          <Text style={{ textAlign: 'center', fontSize: 10.5, color: stone[500], lineHeight: 17, paddingHorizontal: 8, paddingTop: 16 }}>
            By continuing, you agree to our{' '}
            <Text onPress={() => go('/customer/terms')} style={{ fontSize: 10.5, color: brand.maroon, fontWeight: '600' }}>
              Terms & Conditions
            </Text>{' '}
            and{' '}
            <Text onPress={() => go('/customer/privacy-policy')} style={{ fontSize: 10.5, color: brand.maroon, fontWeight: '600' }}>
              Privacy Policy
            </Text>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  h2: { fontSize: 16, fontWeight: '700', color: stone[900], marginBottom: 4 },
  label: { fontSize: 12, fontWeight: '600', color: stone[700], marginBottom: 6 },
  field: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: stone[300], backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 4, minHeight: 44 },
  input: { flex: 1, color: stone[900], fontWeight: '500', fontSize: 13, paddingVertical: 6 },
  err: { color: red[500], fontSize: 12, marginBottom: 8, fontWeight: '500' },
  btn: { width: '100%', paddingVertical: 12, marginTop: 8, borderRadius: 12, backgroundColor: brand.maroon, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnOff: { backgroundColor: stone[300] },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  otpBox: { width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: stone[300], backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }
});
