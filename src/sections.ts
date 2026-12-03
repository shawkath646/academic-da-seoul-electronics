export interface SectionMeta {
  id: string;
  label: string;
  chapter: 'Customer Perspective' | 'Business Perspective';
}

/** Continuous single-page order of interactive views: Customer Perspective → Business Perspective. */
export const SECTIONS: SectionMeta[] = [
  { id: 'market', label: 'Shopping Activity Map', chapter: 'Customer Perspective' },
  { id: 'screening', label: '74 District & Product Markets', chapter: 'Business Perspective' },
  { id: 'simulator', label: 'Profitability & Future Sales', chapter: 'Business Perspective' },
];

export const sectionIndex = (id: string) => SECTIONS.findIndex((s) => s.id === id);
export const sectionNumber = (id: string) => sectionIndex(id) + 1;
