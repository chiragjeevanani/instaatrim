// Port of web components/ReferEarnModal.jsx — referral code with copy + native share sheet.
import React, { useState, useEffect } from 'react';
import { View, Share } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { X, Copy, Share2, Gift, Check } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { api } from '../shared/services/api';
import { SOCKET_URL } from '../config';
import { CenterModal } from './ui/Overlay';
import { Text } from './ui/Text';
import { Press } from './ui/Press';
import { brand, stone, amber, emerald, pageGradient } from '../theme';

export const ReferEarnModal = () => {
  const { isReferModalOpen, setIsReferModalOpen, user, showToast } = useCustomer();
  const [copied, setCopied] = useState(false);
  const [campaign, setCampaign] = useState(null);

  useEffect(() => {
    if (isReferModalOpen) {
      api.campaigns
        .referral()
        .then((data) => data && setCampaign(data))
        .catch(() => {});
    }
  }, [isReferModalOpen]);

  if (!isReferModalOpen) return null;

  const referralCode = user?.referralCode || campaign?.defaultCode || 'DRIMSTYLE50';
  const title = campaign?.title || 'Refer & Earn ₹150';
  const close = () => setIsReferModalOpen(false);

  const handleCopy = () => {
    Clipboard.setStringAsync(referralCode).catch(() => {});
    setCopied(true);
    showToast('Referral code copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = () => {
    Share.share({ title: 'DrimStyle Salon Booking', message: `Book top salons with my code ${referralCode} and get ₹100 OFF! ${SOCKET_URL}` }).catch(() => handleCopy());
  };

  return (
    <CenterModal visible onClose={close} maxWidth={360}>
      <LinearGradient colors={pageGradient} style={{ borderRadius: 16, padding: 16, gap: 12, borderWidth: 1, borderColor: 'rgba(233,213,255,0.8)', alignItems: 'stretch' }}>
        <Press onPress={close} style={{ position: 'absolute', top: 12, right: 12, padding: 4, zIndex: 2 }} accessibilityLabel="Close">
          <X size={16} color={stone[500]} />
        </Press>
        <LinearGradient colors={[amber[400], amber[200]]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={{ width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 4 }}>
          <Gift size={24} color={stone[900]} />
        </LinearGradient>
        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: stone[900], textAlign: 'center' }}>{title}</Text>
          {campaign ? (
            <Text style={{ fontSize: 11, color: stone[600], marginTop: 4, lineHeight: 18, textAlign: 'center' }}>{campaign.description}</Text>
          ) : (
            <Text style={{ fontSize: 11, color: stone[600], marginTop: 4, lineHeight: 18, textAlign: 'center' }}>
              Share your link with friends. They get <Text style={{ fontSize: 11, fontWeight: '700', color: brand.maroon }}>₹100 OFF</Text>, and you get{' '}
              <Text style={{ fontSize: 11, fontWeight: '700', color: amber[700] }}>₹150 credits</Text>!
            </Text>
          )}
        </View>
        <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: 'rgba(214,211,209,0.7)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ paddingLeft: 6 }}>
            <Text style={{ fontSize: 9, color: stone[400], fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>Your Code</Text>
            <Text style={{ fontSize: 14, fontWeight: '800', color: stone[900], letterSpacing: 0.7 }}>{referralCode}</Text>
          </View>
          <Press onPress={handleCopy} style={{ paddingHorizontal: 10, paddingVertical: 6, backgroundColor: stone[900], borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {copied ? <Check size={12} color={emerald[400]} /> : <Copy size={12} color="#fff" />}
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{copied ? 'Copied' : 'Copy'}</Text>
          </Press>
        </View>
        <Press onPress={handleShare} scale={0.985} style={{ width: '100%', paddingVertical: 11, backgroundColor: brand.maroon, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Share2 size={14} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Share via WhatsApp</Text>
        </Press>
      </LinearGradient>
    </CenterModal>
  );
};

export default ReferEarnModal;
