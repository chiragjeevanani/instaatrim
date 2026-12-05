// Port of web pages/AddressLocationPage.jsx — city/area search, GPS, saved addresses.
import React, { useState, useEffect } from 'react';
import { View, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, Search, Navigation, MapPinOff, CheckCircle2, MapPin } from 'lucide-react-native';
import { useCustomer } from '../src/context/CustomerContext';
import { requestCurrentPosition, reverseGeocode, searchPlaces } from '../src/shared/lib/geo';
import { Screen } from '../src/components/ui/Screen';
import { Text, TextInput } from '../src/components/ui/Text';
import { Press } from '../src/components/ui/Press';
import { back, replace } from '../src/lib/nav';
import { brand, stone, purple, red, green, shadow } from '../src/theme';

export default function LocationScreen() {
  const { currentLocation, setCurrentLocation, savedLocations, addLocation, showToast } = useCustomer();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [locateState, setLocateState] = useState('idle');
  const [locateError, setLocateError] = useState(null);

  // Short queries clear the list right away; longer ones are searched after a 400ms pause.
  const handleQueryChange = (text) => {
    setSearchQuery(text);
    if (text.trim().length < 2) {
      setSearchResults([]);
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (!searchQuery || searchQuery.trim().length < 2) return undefined;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        setSearchResults(await searchPlaces(searchQuery));
      } catch {
        // keep previous results
      } finally {
        setIsSearching(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSelectLocation = (loc) => {
    setCurrentLocation(loc, true);
    showToast(`Location set to ${loc.area || loc.city}`);
    replace('/customer');
  };

  const handleUseCurrentLocation = async () => {
    setLocateState('locating');
    setLocateError(null);
    try {
      const { lat, lng } = await requestCurrentPosition();
      const detected = await reverseGeocode(lat, lng);
      const newLoc = {
        id: `gps-${Date.now()}`,
        area: detected.area || 'Current Area',
        city: detected.city || '',
        landmark: detected.landmark || 'Detected via GPS',
        address: detected.address || `${detected.area}, ${detected.city}`,
        pincode: detected.pincode || '',
        lat,
        lng,
        isCurrent: true,
        isGPS: true
      };
      setCurrentLocation(newLoc);
      if (typeof addLocation === 'function') {
        try {
          await addLocation(newLoc);
        } catch {
          // saving is optional
        }
      }
      setLocateState('idle');
      showToast(`📍 Location detected: ${newLoc.area}, ${newLoc.city}`);
      replace('/customer');
    } catch (err) {
      setLocateState('error');
      setLocateError(err.message || 'Could not determine your location.');
    }
  };

  const otherSavedLocations = (savedLocations || []).filter((l) => l.id !== currentLocation?.id && l.area !== currentLocation?.area);
  const currentTitle =
    currentLocation &&
    (currentLocation.area && currentLocation.area.toLowerCase() !== (currentLocation.city || '').toLowerCase()
      ? `${currentLocation.area}, ${currentLocation.city}`
      : currentLocation.landmark
      ? `${currentLocation.landmark}, ${currentLocation.city}`
      : currentLocation.city);

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <View style={{ paddingTop: 12, paddingHorizontal: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Press onPress={back} style={{ padding: 4, marginLeft: -4 }} accessibilityLabel="Go back">
              <ArrowLeft size={16} color={stone[700]} />
            </Press>
            <Text style={{ fontSize: 14, fontWeight: '700', color: stone[900], letterSpacing: -0.3 }}>Select Location / City</Text>
          </View>
          <View style={{ justifyContent: 'center' }}>
            <Search size={14} color={stone[500]} style={{ position: 'absolute', left: 12, zIndex: 1 }} />
            <TextInput
              value={searchQuery}
              onChangeText={handleQueryChange}
              placeholder="Search city, area, locality..."
              autoFocus
              returnKeyType="search"
              style={s.search}
            />
            {isSearching && <ActivityIndicator size="small" color={brand.maroon} style={{ position: 'absolute', right: 12 }} />}
          </View>
        </View>

        {searchResults.length > 0 && (
          <View style={{ paddingHorizontal: 14, marginTop: 12 }}>
            <View style={[s.results, shadow.md]}>
              <Text style={s.resultsHead}>Matching Places</Text>
              {searchResults.map((place, idx) => (
                <Press
                  key={idx}
                  scale={1}
                  onPress={() =>
                    handleSelectLocation({ id: `place-${idx}-${Date.now()}`, area: place.area, city: place.city, address: place.address, pincode: place.pincode, lat: place.lat, lng: place.lng })
                  }
                  style={({ pressed }) => [s.resultRow, pressed && { backgroundColor: purple[100] }]}
                >
                  <MapPin size={16} color={brand.maroon} style={{ marginTop: 2 }} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{place.area || place.city}</Text>
                    <Text numberOfLines={1} style={{ fontSize: 11, color: stone[500] }}>{place.address}</Text>
                  </View>
                </Press>
              ))}
            </View>
          </View>
        )}

        <View style={{ paddingHorizontal: 14, marginTop: 12 }}>
          <Press onPress={handleUseCurrentLocation} disabled={locateState === 'locating'} scale={0.985} style={{ opacity: locateState === 'locating' ? 0.7 : 1 }}>
            <LinearGradient colors={[brand.maroon, purple[900]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.gps}>
              {locateState === 'locating' ? (
                <>
                  <ActivityIndicator size="small" color="#fff" />
                  <Text style={s.gpsText}>Detecting precise GPS location…</Text>
                </>
              ) : (
                <>
                  <Navigation size={16} color="#fff" fill="#fff" />
                  <Text style={s.gpsText}>Use Current Device Location (GPS)</Text>
                </>
              )}
            </LinearGradient>
          </Press>
          {locateState === 'error' && (
            <View style={s.error}>
              <MapPinOff size={14} color={red[600]} style={{ marginTop: 2 }} />
              <Text style={{ fontSize: 11, color: red[700], lineHeight: 15, flex: 1 }}>{locateError}</Text>
            </View>
          )}
        </View>

        {currentLocation && (
          <View style={{ paddingHorizontal: 14, marginTop: 16 }}>
            <View style={s.current}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(136,19,55,0.1)', alignItems: 'center', justifyContent: 'center' }}>
                  <MapPin size={16} color={brand.maroon} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 10, textTransform: 'uppercase', fontWeight: '700', color: brand.maroon, letterSpacing: 0.5 }}>Live Active Location</Text>
                    {currentLocation?.isGPS && (
                      <Text style={{ fontSize: 9, fontWeight: '700', backgroundColor: green[100], color: green[700], paddingHorizontal: 6, borderRadius: 9999, overflow: 'hidden' }}>GPS Live</Text>
                    )}
                  </View>
                  <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{currentTitle}</Text>
                  <Text numberOfLines={2} style={{ fontSize: 10.5, color: stone[500], marginTop: 2, lineHeight: 14 }}>{currentLocation.address}</Text>
                </View>
              </View>
              <CheckCircle2 size={16} color={brand.maroon} style={{ marginLeft: 8 }} />
            </View>
          </View>
        )}

        {otherSavedLocations.length > 0 && (
          <View style={{ paddingHorizontal: 14, marginTop: 16 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: stone[400], textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Saved Addresses</Text>
            <View style={{ gap: 8 }}>
              {otherSavedLocations.map((loc) => (
                <Press key={loc.id} scale={0.99} onPress={() => handleSelectLocation(loc)} style={s.saved}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: stone[900] }}>{loc.area || loc.city}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 10, color: stone[500], marginTop: 2 }}>{loc.address}</Text>
                </Press>
              ))}
            </View>
          </View>
        )}

        <View style={{ marginTop: 32, paddingHorizontal: 24 }}>
          <Text style={{ fontSize: 11, color: stone[400], textAlign: 'center' }}>Salons and services are dynamically displayed based on your selected city and area.</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  search: { height: 40, paddingLeft: 32, paddingRight: 32, fontSize: 13, backgroundColor: '#fff', color: stone[900], borderRadius: 16, borderWidth: 1, borderColor: purple[200] },
  results: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: purple[100], overflow: 'hidden' },
  resultsHead: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: stone[50], fontSize: 10.5, fontWeight: '700', color: stone[500], textTransform: 'uppercase', letterSpacing: 0.5 },
  resultRow: { padding: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderTopWidth: 1, borderTopColor: stone[100] },
  gps: { height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  gpsText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  error: { marginTop: 8, backgroundColor: red[50], borderWidth: 1, borderColor: red[200], borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  current: { padding: 12, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 16, borderWidth: 2, borderColor: 'rgba(136,19,55,0.3)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  saved: { padding: 12, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: stone[200] }
});
