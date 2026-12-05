// Port of web pages/EditProfilePage.jsx (routes /customer/profile and /customer/edit-profile).
import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, User, Mail, Phone, Calendar, Sparkles, Check, ShieldCheck, Save, Crown, Wallet } from 'lucide-react-native';
import { useCustomer } from '../src/context/CustomerContext';
import { Screen } from '../src/components/ui/Screen';
import { Text, TextInput } from '../src/components/ui/Text';
import { Press } from '../src/components/ui/Press';
import { go } from '../src/lib/nav';
import { useLightStatusBar } from '../src/lib/useLightStatusBar';
import { brand, stone, purple, amber, emerald, red } from '../src/theme';

// Native has no <input type="date">: the date is typed as YYYY-MM-DD (the format the web sends).
const isValidDob = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime()) && new Date(v) <= new Date();

const formFromUser = (user) => ({
  name: user?.name || '',
  email: user?.email || '',
  phone: user?.phone || '',
  gender: user?.gender || 'female',
  dob: user?.dob ? String(user.dob).slice(0, 10) : ''
});

const Field = ({ label, icon: Icon, right, children }) => (
  <View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
      <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[700] }}>{label}</Text>
      {right}
    </View>
    <View style={{ justifyContent: 'center' }}>
      <Icon size={16} color={stone[400]} style={{ position: 'absolute', left: 12, zIndex: 1 }} />
      {children}
    </View>
  </View>
);

export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  useLightStatusBar();
  const { user, updateProfile, fetchMyProfile } = useCustomer();
  const [formData, setFormData] = useState(() => formFromUser(user));
  // Re-fill the form whenever the profile object changes (e.g. after fetchMyProfile), like the web's effect.
  const [syncedUser, setSyncedUser] = useState(user);
  if (user !== syncedUser) {
    setSyncedUser(user);
    if (user) setFormData(formFromUser(user));
  }
  const [isSaving, setIsSaving] = useState(false);
  const [successSaved, setSuccessSaved] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef(null);

  useEffect(() => {
    fetchMyProfile();
  }, [fetchMyProfile]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const set = (k) => (v) => setFormData((f) => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    if (!formData.name.trim()) return;
    if (formData.dob && !isValidDob(formData.dob)) {
      setError('Enter date of birth as YYYY-MM-DD');
      return;
    }
    setError('');
    setIsSaving(true);
    try {
      await updateProfile({ name: formData.name.trim(), email: formData.email.trim(), phone: formData.phone.trim(), gender: formData.gender, dob: formData.dob });
      setSuccessSaved(true);
      timer.current = setTimeout(() => {
        setSuccessSaved(false);
        go('/customer/account');
      }, 700);
    } catch {
      // Handled in context toast
    } finally {
      setIsSaving(false);
    }
  };

  const initial = formData.name ? formData.name.charAt(0).toUpperCase() : 'U';
  const saveDisabled = isSaving || !formData.name.trim();

  return (
    <Screen topInset={false}>
      <View style={[s.header, { paddingTop: insets.top + 14 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Press onPress={() => go('/customer/account')} style={{ padding: 6, marginLeft: -4, borderRadius: 9999 }} accessibilityLabel="Back to Account">
            <ArrowLeft size={20} color={stone[300]} />
          </Press>
          <View>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#fff' }}>Edit Profile</Text>
            <Text style={{ fontSize: 10, color: stone[400] }}>Personal details & preferences</Text>
          </View>
        </View>
        <LinearGradient colors={[amber[400], amber[200]]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontWeight: '700', fontSize: 12, color: stone[950] }}>{initial}</Text>
        </LinearGradient>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
          <View style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
            <View>
              <LinearGradient colors={[purple[700], brand.maroon]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontWeight: '700', fontSize: 20, color: '#fff' }}>{initial}</Text>
              </LinearGradient>
              {user?.isElite && (
                <View style={{ position: 'absolute', bottom: -4, right: -4, backgroundColor: amber[400], padding: 4, borderRadius: 9999 }}>
                  <Crown size={12} color={stone[950]} fill={stone[950]} />
                </View>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '700', color: stone[900], flexShrink: 1 }}>{formData.name || 'Your Name'}</Text>
                {user?.isElite && <Text style={{ backgroundColor: amber[100], color: amber[900], fontSize: 8.5, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden', textTransform: 'uppercase' }}>Elite Member</Text>}
              </View>
              <Text style={{ fontSize: 11, color: stone[500], marginTop: 2 }}>{formData.phone ? `+91 ${formData.phone}` : 'No phone linked'}</Text>
              <Text numberOfLines={1} style={{ fontSize: 10, color: stone[400] }}>{formData.email || 'No email linked'}</Text>
            </View>
          </View>

          <LinearGradient colors={[amber[500], amber[600]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
                <Wallet size={20} color="#fff" />
              </View>
              <View>
                <Text style={{ fontSize: 10, fontWeight: '600', letterSpacing: 0.4, textTransform: 'uppercase', color: amber[100] }}>Wallet Cashback Balance</Text>
                <Text style={{ fontSize: 20, fontWeight: '900', color: '#fff', marginTop: 2 }}>₹{user?.wallet_balance || 0}</Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 9.5, backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden', fontWeight: '500', color: '#fff' }}>Auto-redeemable 50%</Text>
              <Text style={{ fontSize: 9, color: amber[100], marginTop: 4 }}>Active & Ready</Text>
            </View>
          </LinearGradient>

          <View style={[s.card, { gap: 14 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <User size={14} color={brand.maroon} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>Basic Information</Text>
            </View>
            <Field label={<Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[700] }}>Full Name <Text style={{ fontSize: 10.5, color: red[500] }}>*</Text></Text>} icon={User}>
              <TextInput value={formData.name} onChangeText={set('name')} placeholder="e.g. Ananya Sharma" autoComplete="name" style={s.input} />
            </Field>
            <Field label="Mobile Number" icon={Phone}>
              <TextInput value={formData.phone} onChangeText={set('phone')} placeholder="7000792773" keyboardType="phone-pad" autoComplete="tel" style={s.input} />
            </Field>
            <Field label="Email Address" icon={Mail}>
              <TextInput value={formData.email} onChangeText={set('email')} placeholder="ananya.sharma@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" style={s.input} />
            </Field>
            <View>
              <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[700], marginBottom: 6 }}>Gender</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {[
                  { id: 'female', label: 'Female' },
                  { id: 'male', label: 'Male' },
                  { id: 'other', label: 'Other' }
                ].map((g) => {
                  const active = formData.gender === g.id;
                  return (
                    <Press key={g.id} onPress={() => set('gender')(g.id)} style={{ flex: 1, paddingVertical: 8, borderRadius: 12, borderWidth: 1, alignItems: 'center', borderColor: active ? brand.maroon : stone[200], backgroundColor: active ? purple[50] : stone[50] }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: active ? brand.maroon : stone[600] }}>{g.label}</Text>
                    </Press>
                  );
                })}
              </View>
            </View>
            <Field
              label="Date of Birth"
              icon={Calendar}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={10} color={amber[600]} />
                  <Text style={{ fontSize: 9.5, color: amber[600], fontWeight: '600' }}>Birthday surprise perks</Text>
                </View>
              }
            >
              <TextInput value={formData.dob} onChangeText={(t) => set('dob')(t.replace(/[^0-9-]/g, '').slice(0, 10))} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" style={s.input} />
            </Field>
            {error ? <Text style={{ fontSize: 11, color: red[600], fontWeight: '600' }}>{error}</Text> : null}
          </View>

          <View style={{ backgroundColor: 'rgba(236,253,245,0.8)', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: 'rgba(167,243,208,0.7)', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={16} color={emerald[700]} />
            <Text style={{ fontSize: 10.5, color: emerald[800], flex: 1 }}>Your contact information is strictly protected and encrypted per DrimStyle Privacy Policy.</Text>
          </View>

          <View style={{ paddingTop: 8, flexDirection: 'row', gap: 10 }}>
            <Press onPress={() => go('/customer/account')} style={{ flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: stone[300], alignItems: 'center' }}>
              <Text style={{ fontWeight: '700', fontSize: 12, color: stone[700] }}>Cancel</Text>
            </Press>
            <Press onPress={handleSubmit} disabled={saveDisabled} scale={0.98} style={{ flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: brand.maroon, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: saveDisabled ? 0.5 : 1 }}>
              {successSaved ? <Check size={16} color={emerald[400]} /> : isSaving ? null : <Save size={16} color="#fff" />}
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{successSaved ? 'Saved!' : isSaving ? 'Saving...' : 'Save Profile'}</Text>
            </Press>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: 'rgba(28,25,23,0.95)', paddingHorizontal: 16, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)' },
  input: { width: '100%', paddingLeft: 36, paddingRight: 12, paddingVertical: 8, backgroundColor: stone[50], borderWidth: 1, borderColor: stone[200], borderRadius: 12, fontSize: 12, color: stone[900] }
});
