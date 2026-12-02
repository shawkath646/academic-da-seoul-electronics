import { useMemo, useState } from 'react';
import { Briefcase, Users } from 'lucide-react';
import { seoulData } from './data/seoulData';
import { SECTIONS } from './sections';
import { ThemeProvider } from './theme/ThemeProvider';
import { useActiveSection } from './hooks/useActiveSection';
import { SectionRail, TopBar } from './components/Navigation';
import { DistrictExplorer } from './components/DistrictExplorer';
import {
  AggregateIllusionSection,
  ScreeningSection,
} from './components/MatchedPairsAnalysis';
import { TycoonSimulator } from './components/TycoonSimulator';
import { ForecastSection } from './components/ForecastSection';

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

function StoryWorkspace() {
  const sectionIds = useMemo(() => SECTIONS.map((s) => s.id), []);
  const activeSection = useActiveSection(sectionIds);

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

  return (
    <div className="min-h-screen bg-paper text-body">
      <a
        href="#overview"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-float"
      >
        Skip to content
      </a>

      <TopBar activeSection={activeSection} />

      <div className="mx-auto max-w-380 px-4 sm:px-6 lg:px-8">
        <div className="lg:flex lg:gap-6">
          <SectionRail activeSection={activeSection} />

          <main className="min-w-0 flex-1 pb-16">
            <header id="overview" className="scroll-mt-16 pt-6 sm:pt-8">
              <h1 className="text-[1.75rem] sm:text-[2.25rem] lg:text-[2.5rem] font-semibold tracking-tight leading-[1.12] text-ink">
                Seoul Electronics Retail Analytics
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-muted">
                Interactive Companion · Seoul Open Data OA-22176 · 2021 Q1 – 2026 Q2
              </p>
            </header>

            {/* GROUP 1 · CUSTOMER PERSPECTIVE */}
            <PerspectiveDivider
              id="group-customer"
              groupLabel="Group 01 · Customer Perspective"
              title="Where, when & how Seoul shoppers buy"
              subtitle="Interactive district map, busyness & chill hours"
              icon={<Users className="h-4 w-4" />}
            />

            {/* 01 · District Map & Shopper Busyness */}
            <DistrictExplorer
              data={seoulData}
              selectedDistrict={selectedDistrict}
              setSelectedDistrict={setSelectedDistrict}
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
            />

            {/* GROUP 2 · BUSINESS PERSPECTIVE */}
            <PerspectiveDivider
              id="group-business"
              groupLabel="Group 02 · Business Perspective"
              title="Where should Seoul’s next electronics pop-up go?"
              subtitle="Live sensitivity switches, 74-market explorer, break-even simulator & Ridge forecast"
              icon={<Briefcase className="h-4 w-4" />}
            />

            {/* 02 · Yongsan Sensitivity */}
            <AggregateIllusionSection
              data={seoulData}
              includeYongsanComputers={includeYongsanComputers}
              setIncludeYongsanComputers={setIncludeYongsanComputers}
              includeYongsanOthers={includeYongsanOthers}
              setIncludeYongsanOthers={setIncludeYongsanOthers}
            />

            {/* 03 · 74-Pair Explorer & Candidate Drivers */}
            <ScreeningSection data={seoulData} />

            {/* 04 · Pop-Up Break-Even & Seasonal Ridge Forecast */}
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
            >
              <ForecastSection
                data={seoulData}
                district={simDistrict}
                category={simCategory}
              />
            </TycoonSimulator>
          </main>
        </div>
      </div>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <StoryWorkspace />
    </ThemeProvider>
  );
}

export default App;
