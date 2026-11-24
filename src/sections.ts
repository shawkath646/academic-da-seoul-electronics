export interface SectionMeta {
  id: string;
  label: string;
  chapter: 'Overview' | 'Customer Perspective' | 'Business Perspective';
}

/** Continuous single-page order: Shared Dataset Overview → Customer Perspective → Business Perspective. */
export const SECTIONS: SectionMeta[] = [
  { id: 'overview', label: 'Dataset overview', chapter: 'Overview' },
  { id: 'market', label: 'District map & chill', chapter: 'Customer Perspective' },
  { id: 'volume', label: 'Traffic vs. spend', chapter: 'Customer Perspective' },
  { id: 'facts', label: 'Shopper facts', chapter: 'Customer Perspective' },
  { id: 'findings', label: 'Three site traps', chapter: 'Business Perspective' },
  { id: 'aggregate', label: 'Yongsan sensitivity', chapter: 'Business Perspective' },
  { id: 'screening', label: '74-pair screen', chapter: 'Business Perspective' },
  { id: 'head-to-head', label: 'Head-to-head', chapter: 'Business Perspective' },
  { id: 'simulator', label: 'Pop-up simulator', chapter: 'Business Perspective' },
  { id: 'forecast', label: 'AI sales forecast', chapter: 'Business Perspective' },
];

export const sectionIndex = (id: string) => SECTIONS.findIndex((s) => s.id === id);
export const sectionNumber = (id: string) => sectionIndex(id) + 1;
