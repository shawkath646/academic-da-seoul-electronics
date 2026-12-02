export interface SectionMeta {
  id: string;
  label: string;
  chapter: 'Customer Perspective' | 'Business Perspective';
}

/** Continuous single-page order of interactive views: Customer Perspective → Business Perspective. */
export const SECTIONS: SectionMeta[] = [
  { id: 'market', label: 'District map & chill', chapter: 'Customer Perspective' },
  { id: 'aggregate', label: 'Yongsan sensitivity', chapter: 'Business Perspective' },
  { id: 'screening', label: '74-market explorer', chapter: 'Business Perspective' },
  { id: 'simulator', label: 'Break-even & forecast', chapter: 'Business Perspective' },
];

export const sectionIndex = (id: string) => SECTIONS.findIndex((s) => s.id === id);
export const sectionNumber = (id: string) => sectionIndex(id) + 1;
