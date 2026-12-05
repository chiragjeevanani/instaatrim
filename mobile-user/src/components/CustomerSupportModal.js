// Port of web components/CustomerSupportModal.jsx — raise a support ticket.
import React, { useState } from 'react';
import { View, KeyboardAvoidingView, Platform } from 'react-native';
import { HelpCircle, Send, X } from 'lucide-react-native';
import { useCustomer } from '../context/CustomerContext';
import { useAppData } from '../shared/store/AppDataProvider';
import { CenterModal } from './ui/Overlay';
import { Text, TextInput } from './ui/Text';
import { Press } from './ui/Press';
import { Select } from './ui/Select';
import { brand, stone, purple } from '../theme';

const DEFAULT_TOPICS = ['Booking & Rescheduling', 'Payment & Refund Dispute', 'Salon Experience & Hygiene', 'Elite Membership Inquiry', 'App / Technical Support'];

const Form = ({ onClose }) => {
  const { createSupportTicket } = useCustomer();
  const { state } = useAppData();
  const categories = state.platformSettings?.supportTopics || DEFAULT_TOPICS;
  const [category, setCategory] = useState(categories[0] || 'General Inquiry');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim()) return;
    setIsSubmitting(true);
    await createSupportTicket(subject.trim(), category, message.trim());
    setIsSubmitting(false);
    onClose();
  };

  const input = { width: '100%', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: stone[300], fontSize: 12, color: stone[900] };
  const label = { color: stone[600], fontWeight: '600', marginBottom: 4, fontSize: 12 };
  const disabled = isSubmitting || !subject.trim() || !message.trim();

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 24, padding: 20, gap: 16 }}>
      <Press onPress={onClose} style={{ position: 'absolute', top: 14, right: 14, padding: 4, zIndex: 2 }} accessibilityLabel="Close">
        <X size={16} color={stone[400]} />
      </Press>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: purple[100], alignItems: 'center', justifyContent: 'center' }}>
          <HelpCircle size={20} color={brand.maroon} />
        </View>
        <View>
          <Text style={{ fontWeight: '700', fontSize: 14, color: stone[900] }}>DrimStyle Support Desk</Text>
          <Text style={{ fontSize: 10, color: stone[500] }}>Fast assistance & dispute resolution</Text>
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <View>
          <Text style={label}>Topic</Text>
          <Select
            value={category}
            title="Topic"
            options={categories.map((c) => ({ value: c, label: c }))}
            onChange={setCategory}
            style={{ borderColor: stone[300] }}
            textStyle={{ fontWeight: '400' }}
          />
        </View>
        <View>
          <Text style={label}>Subject</Text>
          <TextInput value={subject} onChangeText={setSubject} placeholder="e.g. Refund inquiry for cancelled haircut" style={input} />
        </View>
        <View>
          <Text style={label}>Message Details</Text>
          <TextInput
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            value={message}
            onChangeText={setMessage}
            placeholder="Please describe how we can assist you..."
            style={[input, { minHeight: 72 }]}
          />
        </View>
        <Press
          onPress={handleSubmit}
          disabled={disabled}
          scale={0.98}
          style={{ width: '100%', paddingVertical: 11, borderRadius: 12, backgroundColor: brand.maroon, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: disabled ? 0.5 : 1 }}
        >
          <Send size={14} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>{isSubmitting ? 'Sending Request...' : 'Send to Support'}</Text>
        </Press>
      </View>
    </View>
  );
};

export const CustomerSupportModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  return (
    <CenterModal visible onClose={onClose} backdrop="rgba(0,0,0,0.65)" maxWidth={384}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Form onClose={onClose} />
      </KeyboardAvoidingView>
    </CenterModal>
  );
};

export default CustomerSupportModal;
