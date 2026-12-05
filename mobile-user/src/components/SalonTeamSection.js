// Port of web components/SalonTeamSection.jsx — salon stylists + chairs + ratings from DB.
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Star, Armchair, Users } from 'lucide-react-native';
import { getJson } from '../shared/services/http';
import { Text } from './ui/Text';
import { brand, stone, purple, amber, rose } from '../theme';

const ratingLabel = (rating, count) => (Number(rating) > 0 ? { text: Number(rating).toFixed(1), count: Number(count) || 0 } : { text: 'New', count: 0 });
const idOf = (v) => (v && typeof v === 'object' ? String(v._id || v.id || '') : String(v || ''));

export const SalonTeamSection = ({ salonId }) => {
  const [staff, setStaff] = useState([]);
  const [stations, setStations] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!salonId) return undefined;
    let alive = true;
    Promise.all([getJson(`/staff/salon/${salonId}`).catch(() => ({})), getJson(`/stations/salon/${salonId}`).catch(() => ({}))]).then(([sRes, stRes]) => {
      if (!alive) return;
      setStaff(Array.isArray(sRes?.data) ? sRes.data : []);
      setStations(Array.isArray(stRes?.data) ? stRes.data : []);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [salonId]);

  const team = useMemo(() => {
    const chairsByStaff = new Map();
    stations.forEach((c) => {
      const sid = idOf(c.staffId);
      if (!sid || c.isActive === false) return;
      chairsByStaff.set(sid, [...(chairsByStaff.get(sid) || []), c.name]);
    });
    return staff
      .filter((p) => p.isActive !== false)
      .map((p) => ({ ...p, chairs: chairsByStaff.get(idOf(p._id || p.id)) || [] }))
      .sort((a, b) => (b.chairs.length > 0) - (a.chairs.length > 0) || (Number(b.rating) || 0) - (Number(a.rating) || 0));
  }, [staff, stations]);

  if (!loaded || team.length === 0) return null;

  return (
    <View style={{ marginTop: 8, backgroundColor: '#fff', paddingTop: 12, paddingBottom: 16, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: 'rgba(231,229,228,0.7)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Users size={14} color={brand.maroon} />
          <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900], textTransform: 'uppercase', letterSpacing: 0.5 }}>Our Stylists ({team.length})</Text>
        </View>
        <Text style={{ fontSize: 10, color: stone[400] }}>Ratings from verified bookings</Text>
      </View>
      <View style={{ gap: 8 }}>
        {team.map((p) => {
          const r = ratingLabel(p.rating, p.reviewCount);
          return (
            <View key={idOf(p._id || p.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(231,229,228,0.8)', backgroundColor: 'rgba(250,250,249,0.4)' }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: rose[100], alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: brand.maroon, fontWeight: '700', fontSize: 14, textTransform: 'uppercase' }}>{(p.name || '?').charAt(0)}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{p.name}</Text>
                  {p.role ? (
                    <Text style={{ fontSize: 9, fontWeight: '700', backgroundColor: purple[100], color: purple[800], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9999, overflow: 'hidden' }}>{p.role}</Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: amber[50], borderWidth: 1, borderColor: amber[200], paddingHorizontal: 6, paddingVertical: 2, borderRadius: 9999 }}>
                    <Star size={10} color={amber[500]} fill={amber[400]} />
                    <Text style={{ fontSize: 9.5, fontWeight: '700', color: amber[900] }}>{r.text}</Text>
                    {r.count > 0 && <Text style={{ fontSize: 9.5, color: stone[500] }}>({r.count})</Text>}
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
                  {p.chairs.length > 0 && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                      <Armchair size={12} color={stone[400]} />
                      <Text style={{ fontSize: 10, color: stone[600] }}>{p.chairs.join(', ')}</Text>
                    </View>
                  )}
                  {Array.isArray(p.serviceCategories) && p.serviceCategories.length > 0 && (
                    <Text numberOfLines={1} style={{ fontSize: 10, color: stone[500], flexShrink: 1 }}>
                      {p.chairs.length > 0 ? '• ' : ''}
                      {p.serviceCategories.slice(0, 3).join(', ')}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
};

export default SalonTeamSection;
