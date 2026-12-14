import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { CoverTab } from './components/CoverTab';
import { CuteBackground } from './components/CuteBackground';
import { DocumentsDrawer } from './components/DocumentsDrawer';
import { Header } from './components/Header';
import { LullyGuideTour } from './components/LullyGuideTour';
import { LullyModal } from './components/LullyModal';
import { MascotWalker } from './components/MascotWalker';
import { PdfReadyTab } from './components/PdfReadyTab';
import { WriteTab } from './components/WriteTab';
import { triggerPdfDownload } from './pdf/pdfGenerator';
import type {
  AbntDocument,
  AbstractData,
  AnnexItem,
  CoverData,
  DocVersionSnapshot,
  FontChoice,
  ReferenceItem,
  Section,
  TabId,
  WorkTemplate,
  WorkspaceState,
  WritingGoal,
} from './types/document';
import { countWordsAndPages } from './utils/abntLinter';
import type { ThemeChoice } from './utils/storage';
import {
  buildBackupBlob,
  createDefaultDocument,
  createDefaultSections,
  duplicateDocument,
  getDefaultWorkNature,
  hasSeenOnboarding,
  loadTheme,
  loadWorkspace,
  markOnboardingSeen,
  parseBackupText,
  saveFavoriteReference,
  saveTheme,
  saveWorkspace,
} from './utils/storage';

function createInitialWorkspace(): WorkspaceState {
  const initialDoc = createDefaultDocument();
  return { activeId: initialDoc.id, documents: [initialDoc] };
}

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(
    createInitialWorkspace,
  );
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('capa');
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(
    'sec_intro',
  );
  const [showDocsDrawer, setShowDocsDrawer] = useState(false);
  const [showLully, setShowLully] = useState(false);
  const [lullyInitialPrompt, setLullyInitialPrompt] = useState<
    string | undefined
  >(undefined);
  const [showOnboarding, setShowOnboarding] = useState(
    () => !hasSeenOnboarding(),
  );
  const [theme, setTheme] = useState<ThemeChoice>(() => loadTheme());
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [versionHistory, setVersionHistory] = useState<
    Record<string, DocVersionSnapshot[]>
  >({});
  const [celebrationEvent, setCelebrationEvent] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const prevMilestoneDocIdRef = useRef<string | null>(null);
  const prevAllFilledRef = useRef(false);
  const prevGoalReachedRef = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  const doc = useMemo(
    () =>
      workspace.documents.find((d) => d.id === workspace.activeId) ??
      workspace.documents[0],
    [workspace],
  );

  function saveSnapshotForDoc(label: string) {
    const snap: DocVersionSnapshot = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      createdAt: Date.now(),
      sections: structuredClone(doc.sections),
      abstract: doc.abstract ? { ...doc.abstract } : undefined,
    };
    setVersionHistory((prev) => ({
      ...prev,
      [doc.id]: [snap, ...(prev[doc.id] ?? [])].slice(0, 8),
    }));
  }

  function restoreSnapshot(snapshotId: string) {
    const list = versionHistory[doc.id] ?? [];
    const target = list.find((s) => s.id === snapshotId);
    if (!target) return;
    setWorkspace((prev) => ({
      ...prev,
      documents: prev.documents.map((d) =>
        d.id === doc.id
          ? {
              ...d,
              sections: structuredClone(target.sections),
              abstract: target.abstract ? { ...target.abstract } : d.abstract,
              updatedAt: Date.now(),
            }
          : d,
      ),
    }));
  }

  // Detecta conquistas (todas as seções preenchidas ou meta batida) para a Lully comemorar
  useEffect(() => {
    if (!hydrated) return;
    const allFilled =
      doc.sections.length > 0 &&
      doc.sections.every((s) => s.content.trim().length > 0);
    const texts = [
      doc.abstract?.enabled ? doc.abstract.text : '',
      ...doc.sections.flatMap((s) => [
        s.content,
        ...s.subsections.map((sub) => sub.content),
      ]),
    ];
    const stats = countWordsAndPages(texts);
    const goal = doc.goal;
    const goalReached = Boolean(
      goal &&
        goal.type !== 'none' &&
        goal.value > 0 &&
        (goal.type === 'pages'
          ? stats.estimatedPages >= goal.value
          : stats.words >= goal.value),
    );

    if (prevMilestoneDocIdRef.current !== doc.id) {
      prevMilestoneDocIdRef.current = doc.id;
      prevAllFilledRef.current = allFilled;
      prevGoalReachedRef.current = goalReached;
      return;
    }

    if (goalReached && !prevGoalReachedRef.current) {
      setCelebrationEvent({
        id: Date.now(),
        text: 'Meta batida!! Você é incrível, parabéns! 🌟💖',
      });
    } else if (allFilled && !prevAllFilledRef.current) {
      setCelebrationEvent({
        id: Date.now(),
        text: 'Trabalho pronto! Todas as seções preenchidas! Arrasou 💖🎉',
      });
    }

    prevAllFilledRef.current = allFilled;
    prevGoalReachedRef.current = goalReached;
  }, [doc, hydrated]);

  // Carrega todos os trabalhos salvos (IndexedDB + localStorage) ao abrir o app
  useEffect(() => {
    let active = true;
    loadWorkspace().then((loaded) => {
      if (!active) return;
      setWorkspace(loaded);
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-save contínuo e silencioso com debounce leve (300ms)
  useEffect(() => {
    if (!hydrated) return;
    setSaveState('saving');

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(() => {
      saveWorkspace(workspace).finally(() => {
        setSaveState('saved');
      });
    }, 300);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [workspace, hydrated]);

  const filledSectionsCount = useMemo(
    () =>
      doc.sections.filter(
        (sec) =>
          sec.content.trim().length > 0 ||
          sec.blocks.length > 0 ||
          sec.subsections.some(
            (sub) => sub.content.trim().length > 0 || sub.blocks.length > 0,
          ),
      ).length,
    [doc.sections],
  );

  const progressPercent = useMemo(() => {
    const coverChecks = [
      Boolean(doc.cover.institution.trim()),
      Boolean(doc.cover.title.trim()),
      Boolean(
        doc.cover.author.trim() ||
          doc.cover.authors?.some((a) => a.trim()),
      ),
      Boolean(doc.cover.city.trim()),
    ];
    const total = coverChecks.length + doc.sections.length;
    const done =
      coverChecks.filter(Boolean).length + filledSectionsCount;
    return total > 0 ? Math.round((done / total) * 100) : 0;
  }, [doc.cover, doc.sections.length, filledSectionsCount]);

  function updateActiveDoc(updater: (prev: AbntDocument) => AbntDocument) {
    setWorkspace((prev) => ({
      ...prev,
      documents: prev.documents.map((item) =>
        item.id === doc.id
          ? { ...updater(item), updatedAt: Date.now() }
          : item,
      ),
    }));
  }

  function handleCoverChange(patch: Partial<CoverData>) {
    updateActiveDoc((prev) => {
      const nextCover = { ...prev.cover, ...patch };
      if (patch.course !== undefined || patch.institution !== undefined) {
        const prevDefault = getDefaultWorkNature(
          prev.cover.template ?? 'relatorio',
          prev.cover.course,
          prev.cover.institution,
        );
        if (
          !prev.cover.workNature.trim() ||
          prev.cover.workNature.trim() === prevDefault.trim()
        ) {
          nextCover.workNature = getDefaultWorkNature(
            nextCover.template ?? 'relatorio',
            nextCover.course,
            nextCover.institution,
          );
        }
      }
      return { ...prev, cover: nextCover };
    });
  }

  function handleSelectTemplate(template: WorkTemplate) {
    updateActiveDoc((prev) => {
      const prevDefault = getDefaultWorkNature(
        prev.cover.template ?? 'relatorio',
        prev.cover.course,
        prev.cover.institution,
      );
      const shouldUpdateNature =
        !prev.cover.workNature.trim() ||
        prev.cover.workNature.trim() === prevDefault.trim();

      const nextNature = shouldUpdateNature
        ? getDefaultWorkNature(
            template,
            prev.cover.course,
            prev.cover.institution,
          )
        : prev.cover.workNature;

      const hasAnySectionContent = prev.sections.some(
        (s) =>
          s.content.trim().length > 0 ||
          s.blocks.length > 0 ||
          s.subsections.length > 0,
      );

      return {
        ...prev,
        cover: {
          ...prev.cover,
          template,
          workNature: nextNature,
        },
        sections: hasAnySectionContent
          ? prev.sections
          : createDefaultSections(template),
      };
    });
  }

  function handleSectionsChange(sections: Section[]) {
    updateActiveDoc((prev) => ({ ...prev, sections }));
  }

  function handleAddReference(ref: ReferenceItem) {
    updateActiveDoc((prev) => ({
      ...prev,
      references: [...prev.references, ref],
    }));
  }

  function handleDeleteReference(id: string) {
    updateActiveDoc((prev) => ({
      ...prev,
      references: prev.references.filter((r) => r.id !== id),
    }));
  }

  function handleFontChange(font: FontChoice) {
    updateActiveDoc((prev) => ({ ...prev, font }));
  }

  function handleCreateNewDocument() {
    const fresh = createDefaultDocument(
      {
        institution: doc.cover.institution,
        course: doc.cover.course,
        author: doc.cover.author,
        authors: doc.cover.authors,
        city: doc.cover.city,
      },
      doc.cover.template ?? 'relatorio',
    );
    setWorkspace((prev) => ({
      activeId: fresh.id,
      documents: [fresh, ...prev.documents],
    }));
    setShowDocsDrawer(false);
    setActiveTab('capa');
    setExpandedSectionId('sec_intro');
  }

  function handleSelectDocument(id: string) {
    setWorkspace((prev) => ({ ...prev, activeId: id }));
    setShowDocsDrawer(false);
  }

  function handleDuplicateDocument(id: string) {
    const source = workspace.documents.find((d) => d.id === id);
    if (!source) return;
    const copy = duplicateDocument(source);
    setWorkspace((prev) => ({
      activeId: copy.id,
      documents: [copy, ...prev.documents],
    }));
    setShowDocsDrawer(false);
    setActiveTab('capa');
  }

  function handleDeleteDocument(id: string) {
    if (workspace.documents.length <= 1) return;
    setWorkspace((prev) => {
      const remaining = prev.documents.filter((d) => d.id !== id);
      const nextActiveId =
        prev.activeId === id ? remaining[0].id : prev.activeId;
      return { activeId: nextActiveId, documents: remaining };
    });
  }

  function handleExportBackup() {
    const { blob, filename } = buildBackupBlob(workspace);
    triggerPdfDownload(blob, filename);
  }

  async function handleImportBackup(file: File) {
    const text = await file.text();
    const { documents: importedDocs, favoriteReferences } =
      parseBackupText(text);

    for (const fav of favoriteReferences) {
      saveFavoriteReference(fav);
    }

    if (importedDocs.length > 0) {
      setWorkspace((prev) => {
        const existingIds = new Set(prev.documents.map((d) => d.id));
        const merged = [
          ...importedDocs.filter((d) => !existingIds.has(d.id)),
          ...prev.documents,
        ];
        return {
          activeId: importedDocs[0].id,
          documents: merged,
        };
      });
    }
  }

  function handleSelectTab(tab: TabId) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCloseOnboarding() {
    markOnboardingSeen();
    setShowOnboarding(false);
  }

  return (
    <div className="relative min-h-screen bg-[var(--canvas-bg)] text-[#1F2937]">
      <CuteBackground />

      <Header
        saveState={saveState}
        documentsCount={workspace.documents.length}
        onOpenDocuments={() => setShowDocsDrawer(true)}
        onOpenHelp={() => setShowOnboarding(true)}
      />

      <main className="animate-app-stage relative z-10 mx-auto max-w-2xl px-4 pb-28 pt-4">
        <div key={activeTab} className="animate-tab-enter">
          {activeTab === 'capa' && (
            <CoverTab
              cover={doc.cover}
              font={doc.font}
              theme={theme}
              progressPercent={progressPercent}
              onChange={handleCoverChange}
              onSelectTemplate={handleSelectTemplate}
              onChangeFont={handleFontChange}
              onChangeTheme={setTheme}
              onNextTab={() => handleSelectTab('escrever')}
            />
          )}

          {activeTab === 'escrever' && (
            <WriteTab
              abstract={
                doc.abstract ?? { enabled: false, text: '', keywords: '' }
              }
              sections={doc.sections}
              references={doc.references}
              annexes={doc.annexes ?? []}
              goal={doc.goal ?? { type: 'none', value: 0 }}
              expandedSectionId={expandedSectionId}
              onToggleSection={(id) =>
                setExpandedSectionId((curr) => (curr === id ? null : id))
              }
              onChangeAbstract={(patch: Partial<AbstractData>) =>
                updateActiveDoc((prev) => ({
                  ...prev,
                  abstract: {
                    enabled: Boolean(prev.abstract?.enabled),
                    text: prev.abstract?.text ?? '',
                    keywords: prev.abstract?.keywords ?? '',
                    ...patch,
                  },
                }))
              }
              onChangeSections={handleSectionsChange}
              onAddReference={handleAddReference}
              onDeleteReference={handleDeleteReference}
              onRestoreReferences={(refs) =>
                updateActiveDoc((prev) => ({ ...prev, references: refs }))
              }
              onChangeAnnexes={(annexes: AnnexItem[]) =>
                updateActiveDoc((prev) => ({ ...prev, annexes }))
              }
              onChangeGoal={(goal: WritingGoal) =>
                updateActiveDoc((prev) => ({ ...prev, goal }))
              }
              versionHistory={versionHistory[doc.id] ?? []}
              onSaveSnapshot={saveSnapshotForDoc}
              onRestoreSnapshot={restoreSnapshot}
            />
          )}

          {activeTab === 'pdf' && (
            <PdfReadyTab
              document={doc}
              onChangeFont={handleFontChange}
              onToggleIncludeLists={(includeLists: boolean) =>
                updateActiveDoc((prev) => ({ ...prev, includeLists }))
              }
              onJumpToCover={() => handleSelectTab('capa')}
              onJumpToSection={(sectionId) => {
                setExpandedSectionId(sectionId);
                handleSelectTab('escrever');
              }}
            />
          )}
        </div>
      </main>

      <MascotWalker
        activeTab={activeTab}
        isGuideActive={showOnboarding}
        celebrationEvent={celebrationEvent}
        onOpenLully={(initialPrompt) => {
          setLullyInitialPrompt(initialPrompt);
          setShowLully(true);
        }}
        onStartGuide={() => setShowOnboarding(true)}
      />

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        filledSectionsCount={filledSectionsCount}
        totalSectionsCount={doc.sections.length}
      />

      {showDocsDrawer && (
        <DocumentsDrawer
          documents={workspace.documents}
          activeId={doc.id}
          onClose={() => setShowDocsDrawer(false)}
          onSelectDocument={handleSelectDocument}
          onCreateNew={handleCreateNewDocument}
          onDuplicate={handleDuplicateDocument}
          onDelete={handleDeleteDocument}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
        />
      )}

      {showLully && (
        <LullyModal
          document={doc}
          initialPrompt={lullyInitialPrompt}
          onClose={() => {
            setShowLully(false);
            setLullyInitialPrompt(undefined);
          }}
          onApplyToSection={(sectionId, newText) => {
            const secTitle =
              doc.sections.find((s) => s.id === sectionId)?.title ?? 'Seção';
            saveSnapshotForDoc(`Antes da Lully alterar "${secTitle}"`);
            updateActiveDoc((prev) => ({
              ...prev,
              sections: prev.sections.map((s) =>
                s.id === sectionId ? { ...s, content: newText } : s,
              ),
            }));
          }}
          onApplyToAbstract={(patch) => {
            saveSnapshotForDoc('Antes da Lully alterar o Resumo');
            updateActiveDoc((prev) => ({
              ...prev,
              abstract: {
                enabled: Boolean(prev.abstract?.enabled),
                text: prev.abstract?.text ?? '',
                keywords: prev.abstract?.keywords ?? '',
                ...patch,
              },
            }));
          }}
        />
      )}

      {showOnboarding && (
        <LullyGuideTour
          onNavigateTab={handleSelectTab}
          onClose={handleCloseOnboarding}
        />
      )}
    </div>
  );
}

export default App;
