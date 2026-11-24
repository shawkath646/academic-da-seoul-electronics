import React, { useState } from 'react';
import { Briefcase, Database, List, Moon, Sun, Users, X } from 'lucide-react';
import { SECTIONS, sectionIndex, type SectionMeta } from '../sections';
import { scrollToSection } from '../hooks/useActiveSection';
import { useTheme } from '../theme/theme';
import { Button } from './ui';
import { cx } from '../utils/formatters';

const CHAPTERS: SectionMeta['chapter'][] = [
  'Overview',
  'Customer Perspective',
  'Business Perspective',
];

/* ------------------------------------------------------------------ Sticky Top Bar */

interface TopBarProps {
  activeSection: string;
  activeView: 'story' | 'datalab';
  onChangeView: (view: 'story' | 'datalab', targetSection?: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeSection, activeView, onChangeView }) => {
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const currentIdx = Math.max(0, sectionIndex(activeSection));
  const current = SECTIONS[currentIdx] ?? SECTIONS[0];

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-line bg-paper/92 backdrop-blur-md">
        <div className="mx-auto flex h-13 max-w-[1520px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {activeView === 'story' && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open section index"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-2 lg:hidden"
              >
                <List className="h-4 w-4 text-accent" />
                <span className="num font-mono">{String(currentIdx + 1).padStart(2, '0')}</span>
                <span className="max-w-[9.5rem] truncate sm:max-w-[14rem]">{current.label}</span>
              </button>
            )}

            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                onChangeView('story', 'overview');
              }}
              className={cx(
                'min-w-0 items-baseline gap-2',
                activeView === 'story' ? 'hidden lg:flex' : 'flex'
              )}
            >
              <span className="font-display text-[0.9375rem] font-semibold tracking-tight text-ink truncate">
                Seoul Electronics Retail Analytics
              </span>
              <span className="hidden sm:inline text-xs text-muted">
                OA-22176 · 2021 Q1 – 2026 Q2
              </span>
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onChangeView('story', 'group-customer')}
              title="Jump to Customer Perspective"
              className={cx(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                activeView === 'story' && current.chapter === 'Customer Perspective'
                  ? 'border-accent bg-accent-soft text-accent font-semibold'
                  : 'border-line bg-surface text-ink hover:bg-surface-2'
              )}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Customer</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeView('story', 'group-business')}
              title="Jump to Business Perspective"
              className={cx(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                activeView === 'story' && current.chapter === 'Business Perspective'
                  ? 'border-accent bg-accent-soft text-accent font-semibold'
                  : 'border-line bg-surface text-ink hover:bg-surface-2'
              )}
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>Business</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeView(activeView === 'datalab' ? 'story' : 'datalab')}
              title="Open Raw Data & EDA Lab"
              className={cx(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                activeView === 'datalab'
                  ? 'border-accent bg-accent-soft text-accent font-semibold'
                  : 'border-line bg-surface text-ink hover:bg-surface-2'
              )}
            >
              <Database className="h-3.5 w-3.5" />
              <span>Data Lab</span>
            </button>

            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              <span className="hidden sm:inline">{theme === 'light' ? 'Dark' : 'Light'}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Section Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Section index">
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-64 max-w-[82vw] flex-col border-r border-line bg-surface p-4 shadow-float">
            <div className="flex items-center justify-between border-b border-line pb-2.5">
              <span className="text-sm font-semibold text-ink">Sections</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close section index"
                className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex-1 overflow-y-auto">
              <SectionList
                activeSection={activeSection}
                onSelect={(id) => {
                  setDrawerOpen(false);
                  scrollToSection(id);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/* ------------------------------------------------------------------ Compact Desktop Section Rail */

export const SectionRail: React.FC<{ activeSection: string }> = ({ activeSection }) => (
  <aside
    aria-label="Analysis sections"
    className="no-print hidden lg:block lg:w-44 xl:w-48 lg:shrink-0"
  >
    <div className="sticky top-18 pr-1">
      <SectionList activeSection={activeSection} onSelect={scrollToSection} />
    </div>
  </aside>
);

const SectionList: React.FC<{ activeSection: string; onSelect: (id: string) => void }> = ({
  activeSection,
  onSelect,
}) => (
  <nav className="space-y-4">
    {CHAPTERS.map((chapter) => {
      const items = SECTIONS.filter((s) => s.chapter === chapter);
      return (
        <div key={chapter}>
          <div className="eyebrow mb-1.5 px-2 text-[10px]">{chapter}</div>
          <ul className="space-y-0.5">
            {items.map((sec) => {
              const idx = sectionIndex(sec.id) + 1;
              const isActive = sec.id === activeSection;
              return (
                <li key={sec.id}>
                  <a
                    href={`#${sec.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelect(sec.id);
                    }}
                    aria-current={isActive ? 'location' : undefined}
                    className={cx(
                      'group flex items-center gap-2 rounded-md px-2 py-1 text-[0.8125rem] transition-colors',
                      isActive
                        ? 'bg-accent-soft font-semibold text-accent'
                        : 'text-body hover:bg-surface-2 hover:text-ink'
                    )}
                  >
                    <span
                      className={cx(
                        'num font-mono text-[10px]',
                        isActive ? 'font-semibold text-accent' : 'text-muted group-hover:text-body'
                      )}
                    >
                      {String(idx).padStart(2, '0')}
                    </span>
                    <span className="truncate">{sec.label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      );
    })}
  </nav>
);
