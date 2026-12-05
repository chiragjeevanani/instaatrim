// Port of web landing/AppLegalPage.jsx + LegalDocument.jsx + useLandingContent.js
// (Privacy Policy / Terms text from admin-managed landing content, over built-in defaults).
import React, { useEffect, useMemo, useState } from 'react';
import { View, ScrollView, Linking } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { api } from '../shared/services/api';
import { useAppData } from '../shared/store/AppDataProvider';
import { LANDING_DEFAULTS, mergeLandingContent } from '../shared/data/landingDefaults';
import { Screen } from './ui/Screen';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { back, go } from '../lib/nav';
import { brand, stone, purple, rose, amber, headerBg } from '../theme';

let cachedSaved = null;

const useLandingContent = () => {
  const { state } = useAppData();
  const [saved, setSaved] = useState(cachedSaved);
  useEffect(() => {
    let cancelled = false;
    api.landing
      .get()
      .then(({ content }) => {
        cachedSaved = content;
        if (!cancelled) setSaved(content);
      })
      .catch(() => {
        /* Backend unreachable — the built-in defaults still render a complete page */
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const content = useMemo(() => mergeLandingContent(LANDING_DEFAULTS, saved), [saved]);
  const contact = {
    phone: content.footer.phone || state.platformSettings?.supportPhone || '',
    email: content.footer.email || state.platformSettings?.supportEmail || ''
  };
  return { content, contact };
};

const EMAIL_RE = /([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g;
const mail = (addr) => Linking.openURL(`mailto:${addr}`).catch(() => {});

const LegalText = ({ text, style }) => {
  const parts = String(text || '').split(EMAIL_RE);
  return (
    <Text style={style}>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <Text key={i} onPress={() => mail(part)} style={[style, { color: brand.maroon, fontWeight: '600' }]}>
            {part}
          </Text>
        ) : (
          part
        )
      )}
    </Text>
  );
};

export const AppLegalScreen = ({ docKey }) => {
  const { content, contact } = useLandingContent();
  const doc = content.legal[docKey];
  const isPrivacy = docKey === 'privacy';
  const other = isPrivacy ? { label: 'Terms & Conditions', to: '/customer/terms' } : { label: 'Privacy Policy', to: '/customer/privacy-policy' };
  const sections = doc?.sections || [];

  return (
    <Screen>
      <View style={{ backgroundColor: headerBg, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: purple[100], flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Press onPress={back} accessibilityLabel="Go back" style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.8)', borderWidth: 1, borderColor: purple[100], alignItems: 'center', justifyContent: 'center' }}>
          <ArrowLeft size={16} color={stone[700]} strokeWidth={2} />
        </Press>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 9, fontWeight: '700', letterSpacing: 1.5, color: brand.maroon, textTransform: 'uppercase' }}>DrimStyle Legal</Text>
          <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700', color: stone[900], marginTop: 2 }}>{doc?.title}</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 64 }}>
        <View style={{ gap: 12 }}>
          {sections.map((sec, i) => (
            <View key={i} style={{ borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)', padding: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ marginTop: 2, width: 28, height: 28, borderRadius: 14, backgroundColor: rose[50], alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: brand.maroon, fontSize: 12, fontWeight: '700' }}>{i + 1}</Text>
                </View>
                <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: stone[900], lineHeight: 21 }}>{sec.title}</Text>
              </View>
              <LegalText text={sec.body} style={{ marginTop: 10, paddingLeft: 40, fontSize: 13.5, color: stone[600], lineHeight: 22 }} />
            </View>
          ))}
        </View>

        <View style={{ marginTop: 20, borderRadius: 16, backgroundColor: stone[900], padding: 16, gap: 12 }}>
          <Text style={{ fontSize: 13, lineHeight: 21, color: stone[300] }}>
            Questions? Write to{' '}
            <Text onPress={() => contact.email && mail(contact.email)} style={{ fontSize: 13, fontWeight: '600', color: amber[300] }}>
              {contact.email}
            </Text>
          </Text>
          <Press onPress={() => go(other.to)} style={{ backgroundColor: amber[400], borderRadius: 9999, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: stone[950] }}>Read {other.label}</Text>
          </Press>
        </View>
      </ScrollView>
    </Screen>
  );
};

export default AppLegalScreen;
