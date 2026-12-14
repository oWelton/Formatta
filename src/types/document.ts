export type TabId = 'capa' | 'escrever' | 'pdf';

export type FontChoice = 'sans' | 'serif';

export type WorkTemplate = 'relatorio' | 'trabalho' | 'resenha';

export interface CoverData {
  template: WorkTemplate;
  institution: string;
  course: string;
  title: string;
  subtitle: string;
  author: string;
  authors?: string[];
  city: string;
  year: string;
  workNature: string;
}

export interface SavedProfile {
  institution: string;
  course: string;
  author: string;
  authors?: string[];
  city: string;
}

export interface FigureBlock {
  id: string;
  type: 'figure';
  dataUrl: string;
  caption: string;
  source: string;
}

export interface TableBlock {
  id: string;
  type: 'table';
  title: string;
  source: string;
  rawText: string;
  rows: string[][];
}

export interface QuoteBlock {
  id: string;
  type: 'quote';
  text: string;
  citation: string;
}

export type SectionBlock = FigureBlock | TableBlock | QuoteBlock;

export interface Subsection {
  id: string;
  title: string;
  content: string;
  blocks: SectionBlock[];
}

export interface Section {
  id: string;
  title: string;
  content: string;
  blocks: SectionBlock[];
  subsections: Subsection[];
  isDefault?: boolean;
}

export interface ReferenceItem {
  id: string;
  author: string;
  title: string;
  year: string;
  publisher?: string;
  url?: string;
  accessDate?: string;
}

export interface AbstractData {
  enabled: boolean;
  text: string;
  keywords: string;
}

export interface AnnexItem {
  id: string;
  title: string;
  dataUrl: string;
}

export interface WritingGoal {
  type: 'none' | 'pages' | 'words';
  value: number;
}

export interface AbntDocument {
  id: string;
  cover: CoverData;
  abstract?: AbstractData;
  sections: Section[];
  references: ReferenceItem[];
  annexes?: AnnexItem[];
  goal?: WritingGoal;
  includeLists?: boolean;
  font: FontChoice;
  updatedAt: number;
}

export interface WorkspaceState {
  activeId: string;
  documents: AbntDocument[];
}

export interface DocVersionSnapshot {
  id: string;
  label: string;
  createdAt: number;
  sections: Section[];
  abstract?: AbstractData;
}
