import { CheckCircle2, FolderKanban, HelpCircle } from 'lucide-react';

interface HeaderProps {
  saveState: 'saved' | 'saving';
  documentsCount: number;
  onOpenDocuments: () => void;
  onOpenHelp: () => void;
}

export function Header({
  saveState,
  documentsCount,
  onOpenDocuments,
  onOpenHelp,
}: HeaderProps) {
  return (
    <header className="animate-app-header sticky top-0 z-30 border-b border-[var(--accent-border)] bg-[var(--canvas-bg)]/95 backdrop-blur-md safe-top">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 pb-3 pt-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/logo.png"
            alt="Logo Formatta"
            className="h-10 w-10 shrink-0 rounded-2xl object-cover shadow-sm"
          />
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold leading-tight tracking-tight text-[#1F2937]">
              Formatta
            </h1>
            <p className="flex items-center gap-1 whitespace-nowrap text-xs text-[#6B7280]">
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${
                  saveState === 'saving'
                    ? 'animate-pulse text-[var(--accent)]'
                    : 'animate-save-pop text-emerald-500'
                }`}
              />
              <span>
                {saveState === 'saving' ? 'Salvando...' : 'Salvo'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="Como usar o Formatta"
            title="Como usar o Formatta"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--accent-border)] bg-white text-[var(--accent-mid)] transition hover:bg-[var(--accent-soft)] active:scale-95 sm:h-11 sm:w-11"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            id="btn-open-documents"
            onClick={onOpenDocuments}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-[var(--accent-border)] bg-white px-2.5 text-xs font-bold text-[var(--accent-mid)] transition hover:bg-[var(--accent-soft)] active:scale-95 sm:min-h-[44px] sm:px-3 sm:text-sm"
            title="Gerenciar trabalhos salvos no aparelho"
          >
            <FolderKanban className="h-4 w-4" />
            <span>Trabalhos</span>
            {documentsCount > 1 && (
              <span className="rounded-full bg-[var(--accent-border)] px-1.5 py-0.5 text-[11px] font-bold leading-none text-[var(--accent-deep)]">
                {documentsCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
