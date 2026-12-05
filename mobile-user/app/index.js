// Port of web pages/HomePage.jsx (mobile layout only; desktop-only blocks dropped).
import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { api } from '../src/shared/services/api';
import { Screen } from '../src/components/ui/Screen';
import { TopBar } from '../src/components/TopBar';
import { AudienceToggle } from '../src/components/AudienceToggle';
import { TopAdCarousel } from '../src/components/TopAdCarousel';
import { LiveOffersStrip } from '../src/components/LiveOffersStrip';
import { TrendingServices } from '../src/components/TrendingServices';
import { PromotedSalonsStrip } from '../src/components/PromotedSalonsStrip';
import { FeaturedServicesShowcase } from '../src/components/FeaturedServicesShowcase';
import { HeroCarousel } from '../src/components/HeroCarousel';
import { EliteStrip } from '../src/components/EliteStrip';
import { SponsoredDealBanner } from '../src/components/SponsoredDealBanner';
import { BottomNav, BOTTOM_NAV_HEIGHT } from '../src/components/BottomNav';
import { AdOfferModal } from '../src/components/AdOfferModal';

export default function HomeScreen() {
  const [selectedAd, setSelectedAd] = useState(null);
  const [isAdModalOpen, setIsAdModalOpen] = useState(false);
  const [genderFilter, setGenderFilter] = useState('all');

  useEffect(() => {
    api.categories.list().catch(() => {});
  }, []);

  return (
    <Screen>
      <TopBar />
      <ScrollView contentContainerStyle={{ paddingBottom: BOTTOM_NAV_HEIGHT + 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <AudienceToggle selected={genderFilter} onChange={setGenderFilter} />
        <View style={{ paddingTop: 4, gap: 16 }}>
          <TopAdCarousel
            onSelectAd={(ad) => {
              setSelectedAd(ad);
              setIsAdModalOpen(true);
            }}
          />
          <LiveOffersStrip />
          <TrendingServices genderFilter={genderFilter} />
          <PromotedSalonsStrip />
          <FeaturedServicesShowcase genderFilter={genderFilter} />
          <HeroCarousel />
          <EliteStrip />
          <SponsoredDealBanner />
        </View>
      </ScrollView>
      <BottomNav />
      <AdOfferModal ad={selectedAd} isOpen={isAdModalOpen} onClose={() => setIsAdModalOpen(false)} />
    </Screen>
  );
}
