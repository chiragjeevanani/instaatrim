// Port of web components/StylistPicker.jsx — salon staff picker (native select sheet).
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useCustomer } from '../context/CustomerContext';
import { useAppData } from '../shared/store/AppDataProvider';
import { getJson } from '../shared/services/http';
import { API_BASE } from '../config';
import { Text } from './ui/Text';
import { Select } from './ui/Select';
import { stone } from '../theme';

const idOf = (v) => (v && typeof v === 'object' ? String(v._id || v.id || '') : String(v || ''));

export const StylistPicker = ({ salonId: rawSalonId, cartItem = null, style }) => {
  const { bookingSlot, setBookingSlot } = useCustomer();
  const { state } = useAppData();
  const [staff, setStaff] = useState([]);
  let salonId = idOf(rawSalonId ?? cartItem?.salonId);
  if (!/^[a-f0-9]{24}$/i.test(salonId) && cartItem?.id) {
    const svc = (state.services || []).find((s) => String(s.id || s._id) === String(cartItem.id));
    if (svc) salonId = idOf(svc.salonId);
  }
  const selectedId = bookingSlot?.staffId ? String(bookingSlot.staffId) : null;

  const pick = (p) =>
    setBookingSlot((prev) => ({ ...prev, staffId: p ? String(p._id || p.id) : null, staffName: p ? p.name : null }));

  useEffect(() => {
    if (!salonId) return undefined;
    let alive = true;
    getJson(`${API_BASE}/staff/salon/${salonId}`)
      .then((j) => {
        if (!alive) return;
        const list = (Array.isArray(j?.data) ? j.data : []).filter((p) => p.isActive !== false);
        setStaff(list);
        setBookingSlot((prev) =>
          prev?.staffId && !list.some((p) => String(p._id || p.id) === String(prev.staffId)) ? { ...prev, staffId: null, staffName: null } : prev
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salonId]);

  if (staff.length === 0) return null;
  const activeId = selectedId && staff.some((p) => String(p._id || p.id) === selectedId) ? selectedId : null;
  // admin Platform Settings → Staff / Stylist Fee (same value the cart adds when a stylist is picked)
  const stylistFee = Math.max(0, Number(state.platformSettings?.stylistFee) || 0);
  const options = [
    { value: '', label: 'Any Stylist (Salon will assign)' },
    ...staff.map((p) => ({
      value: String(p._id || p.id),
      label: `${p.name}${p.role ? ` — ${p.role}` : ''}${Number(p.rating) > 0 ? ` • ★ ${Number(p.rating).toFixed(1)}` : ''}${stylistFee > 0 ? ` • +₹${stylistFee}` : ''}`
    }))
  ];

  return (
    <View style={[{ backgroundColor: '#fff', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: stone[200], gap: 8 }, style]}>
      <Text style={{ fontSize: 10.5, fontWeight: '700', color: stone[400], textTransform: 'uppercase', letterSpacing: 0.5 }}>Choose Stylist</Text>
      <Select
        title="Choose Stylist"
        value={activeId || ''}
        options={options}
        onChange={(v) => pick(staff.find((p) => String(p._id || p.id) === v) || null)}
      />
    </View>
  );
};

export default StylistPicker;
