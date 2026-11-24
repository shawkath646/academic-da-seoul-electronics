import { useCallback, useMemo, useState } from 'react';
import { Briefcase, Users } from 'lucide-react';
import { seoulData } from './data/seoulData';
import { SECTIONS } from './sections';
import { ThemeProvider } from './theme/ThemeProvider';
import { scrollToSection, useActiveSection } from './hooks/useActiveSection';
import { SectionRail, TopBar } from './components/Navigation';
import { DataLab } from './components/DataLab';
import {
  HeadToHeadSection,
  HeroQuestionSection,
  ThreeTrapsSection,
} from './components/ExecutiveOverview';
import { DistrictExplorer } from './components/DistrictExplorer';
import {
  AggregateIllusionSection,
  ScreeningSection,
  TransactionsVsSalesSection,
} from './components/MatchedPairsAnalysis';
import { TycoonSimulator } from './components/TycoonSimulator';
import { ForecastSection } from './components/ForecastSection';
import { ShopperFactsSection } from './components/ShopperFacts';

function PerspectiveDivider({
  id,
  groupLabel,
  title,
  subtitle,
  icon,
}: {
  id: string;
  groupLabel: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-16 pt-10 pb-2">
      <div className="rounded-xl border border-line-strong bg-surface-2/75 px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            {icon}
          </span>
          <div>
            <div className="eyebrow text-[10px] text-accent">{groupLabel}</div>
            <h2 className="text-lg sm:text-xl font-semibold text-ink">{title}</h2>
          </div>
        </div>
        <span className="text-xs sm:text-sm text-muted">{subtitle}</span>
      </div>
    </div>
  );
}

function StoryWorkspace({ initialView = 'story' }: { initialView?: 'story' | 'datalab' }) {
  const [activeView, setActiveView] = useState<'story' | 'datalab'>(initialView);
  const sectionIds = useMemo(() => SECTIONS.map((s) => s.id), []);
  const activeSection = useActiveSection(sectionIds);

  const handleChangeView = useCallback((view: 'story' | 'datalab', targetSection?: string) => {
    setActiveView(view);
    if (view === 'story') {
      if (targetSection) {
        window.setTimeout(() => scrollToSection(targetSection), 40);
      }
    } else if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // District Explorer State
  const [selectedDistrict, setSelectedDistrict] = useState<string>('Seongdong-gu');
  const [selectedCategory, setSelectedCategory] = useState<string>('Computers and Peripherals');

  // Matched-Pairs Yongsan Sensitivity State
  const [includeYongsanComputers, setIncludeYongsanComputers] = useState<boolean>(true);
  const [includeYongsanOthers, setIncludeYongsanOthers] = useState<boolean>(true);

  // Pop-Up Break-Even Simulator State
  const [simDistrict, setSimDistrict] = useState<string>('Seongdong-gu');
  const [simCategory, setSimCategory] = useState<string>('Computers and Peripherals');
  const [simRent, setSimRent] = useState<number>(4500000);
  const [simStaff, setSimStaff] = useState<number>(3000000);
  const [simMargin, setSimMargin] = useState<number>(25);
  const [simMarketShare, setSimMarketShare] = useState<number>(0.8);

  const handleSelectDistrict = useCallback((district: string, category?: string) => {
    setSelectedDistrict(district);
    if (category) {
      setSelectedCategory(category);
    }
  }, []);

  return (
    <div className="min-h-screen bg-paper text-body">
      <a
        href="#overview"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-float"
      >
        Skip to content
      </a>

      <TopBar activeSection={activeSection} activeView={activeView} onChangeView={handleChangeView} />

      {activeView === 'datalab' ? (
        <DataLab data={seoulData} />
      ) : (
        <div className="mx-auto max-w-[1520px] px-4 sm:px-6 lg:px-8">
          <div className="lg:flex lg:gap-6">
            <SectionRail activeSection={activeSection} />

            <main className="min-w-0 flex-1 pb-16">
            {/* 01 · Shared Dataset Main Overview */}
            <HeroQuestionSection data={seoulData} />

            {/* GROUP 1 · CUSTOMER PERSPECTIVE */}
            <PerspectiveDivider
              id="group-customer"
              groupLabel="Group 01 · Customer Perspective"
              title="Where, when & how Seoul shoppers buy"
              subtitle="Busyness, chill hours, age groups & spending habits"
              icon={<Users className="h-4 w-4" />}
            />

            {/* 02 · District Map & Shopper Busyness */}
            <DistrictExplorer
              data={seoulData}
              selectedDistrict={selectedDistrict}
              setSelectedDistrict={setSelectedDistrict}
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
            />

            {/* 03 · Foot Traffic vs. Spending */}
            <TransactionsVsSalesSection data={seoulData} />

            {/* 04 · Visual Shopper Facts */}
            <ShopperFactsSection data={seoulData} />

            {/* GROUP 2 · BUSINESS PERSPECTIVE */}
            <PerspectiveDivider
              id="group-business"
              groupLabel="Group 02 · Business Perspective"
              title="Where should Seoul’s next electronics pop-up go?"
              subtitle="Site-selection traps, screening 74 → 11 & break-even math"
              icon={<Briefcase className="h-4 w-4" />}
            />

            {/* 04 · Three Site-Selection Traps */}
            <ThreeTrapsSection data={seoulData} />

            {/* 05 · Aggregate Illusion & Yongsan Sensitivity */}
            <AggregateIllusionSection
              data={seoulData}
              includeYongsanComputers={includeYongsanComputers}
              setIncludeYongsanComputers={setIncludeYongsanComputers}
              includeYongsanOthers={includeYongsanOthers}
              setIncludeYongsanOthers={setIncludeYongsanOthers}
              onSelectDistrict={handleSelectDistrict}
            />

            {/* 06 · 74-Pair Commercial Screen */}
            <ScreeningSection data={seoulData} />

            {/* 07 · Head-to-Head & Revenue Decomposition */}
            <HeadToHeadSection data={seoulData} />

            {/* 08 · Pop-Up Break-Even Simulator */}
            <TycoonSimulator
              data={seoulData}
              district={simDistrict}
              setDistrict={setSimDistrict}
              category={simCategory}
              setCategory={setSimCategory}
              rent={simRent}
              setRent={setSimRent}
              staff={simStaff}
              setStaff={setSimStaff}
              margin={simMargin}
              setMargin={setSimMargin}
              marketShare={simMarketShare}
              setMarketShare={setSimMarketShare}
            />

            {/* 10 · Fast Native TS AI Sales Forecast & Feature Figure */}
            <ForecastSection
              data={seoulData}
              district={simDistrict}
              setDistrict={setSimDistrict}
              category={simCategory}
              setCategory={setSimCategory}
            />
          </main>
        </div>
      </div>
      )}
    </div>
  );
}

export function App({ initialView = 'story' }: { initialView?: 'story' | 'datalab' }) {
  return (
    <ThemeProvider>
      <StoryWorkspace initialView={initialView} />
    </ThemeProvider>
  );
}

export default App;
