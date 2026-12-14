import {
  Check,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { AbntDocument, WorkTemplate } from '../types/document';

interface DocumentsDrawerProps {
  documents: AbntDocument[];
  activeId: string;
  onClose: () => void;
  onSelectDocument: (id: string) => void;
  onCreateNew: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<void>;
}

const TEMPLATE_LABELS: Record<WorkTemplate, string> = {
  relatorio: 'Relatório',
  trabalho: 'Trabalho',
  resenha: 'Resenha',
};

function formatEditedDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return 'Agora';
  }
}

export function DocumentsDrawer({
  documents,
  activeId,
  onClose,
  onSelectDocument,
  onCreateNew,
  onDuplicate,
  onDelete,
  onExportBackup,
  onImportBackup,
}: DocumentsDrawerProps) {
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const sortedDocs = [...documents].sort((a, b) => b.updatedAt - a.updatedAt);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupMessage(null);
    try {
      await onImportBackup(file);
      setBackupMessage({
        type: 'success',
        text: 'Backup restaurado com sucesso!',
      });
    } catch (err) {
      setBackupMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível ler este backup.',
      });
    } finally {
      e.target.value = '';
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F2937]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Meus Trabalhos"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#FCE7F3] bg-white p-5 shadow-2xl sm:rounded-3xl safe-bottom">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#1F2937]">
              Meus Trabalhos ({documents.length})
            </h2>
            <p className="mt-0.5 text-sm text-[#6B7280]">
              Alterne, duplique relatórios anteriores ou crie um novo mantendo
              seus dados da capa.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar gerenciador de trabalhos"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FDF2F8] text-[#BE185D] transition hover:bg-[#FCE7F3]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          id="btn-create-new-work"
          onClick={onCreateNew}
          className="btn-primary mb-4 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-bold"
        >
          <FilePlus2 className="h-5 w-5" />
          <span>Criar novo trabalho</span>
        </button>

        <ul className="space-y-2.5">
          {sortedDocs.map((item) => {
            const isActive = item.id === activeId;
            const title = item.cover.title.trim() || 'Trabalho sem título';
            const course = item.cover.course.trim() || 'Disciplina não informada';
            const templateLabel =
              TEMPLATE_LABELS[item.cover.template ?? 'relatorio'];

            return (
              <li
                key={item.id}
                className={`rounded-2xl border p-3.5 transition ${
                  isActive
                    ? 'border-[#EC4899] bg-[#FDF2F8]/80'
                    : 'border-[#FCE7F3] bg-[#FFF9FB]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectDocument(item.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#FCE7F3] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#BE185D]">
                        {templateLabel}
                      </span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EC4899] px-2 py-0.5 text-[10px] font-bold text-white">
                          <Check className="h-3 w-3" />
                          Aberto
                        </span>
                      )}
                      <span className="text-[11px] text-[#6B7280]">
                        • {formatEditedDate(item.updatedAt)}
                      </span>
                    </div>
                    <p className="truncate text-sm font-bold text-[#1F2937]">
                      {title}
                    </p>
                    <p className="truncate text-xs text-[#6B7280]">{course}</p>
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onSelectDocument(item.id)}
                      className="btn-soft flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                    >
                      <FolderOpen className="h-4 w-4" />
                      <span>Abrir</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onDuplicate(item.id)}
                    className="btn-soft flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    <Copy className="h-4 w-4" />
                    <span>Duplicar</span>
                  </button>

                  {documents.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label={`Excluir ${title}`}
                      className="flex min-h-[44px] w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-white text-red-500 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        {/* Backup em 1 Toque */}
        <div className="mt-5 border-t border-[#FCE7F3] pt-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[#6B7280]">
            Cópia de segurança (Backup)
          </p>
          <p className="mb-3 text-xs text-[#6B7280]">
            Salve um arquivo <code className="font-semibold">.formatta</code>{' '}
            para guardar no Google Drive ou WhatsApp caso troque de celular.
          </p>
          <input
            ref={backupInputRef}
            type="file"
            accept=".formatta,.json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              id="btn-export-backup"
              onClick={onExportBackup}
              className="btn-soft flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>Exportar Backup</span>
            </button>
            <button
              type="button"
              id="btn-import-backup"
              onClick={() => backupInputRef.current?.click()}
              className="btn-soft flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span>Restaurar Backup</span>
            </button>
          </div>
          {backupMessage && (
            <p
              className={`mt-2.5 rounded-xl px-3 py-2 text-xs font-medium ${
                backupMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-red-50 text-red-700'
              }`}
            >
              {backupMessage.text}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
