import {
  Check,
  Copy,
  Lightbulb,
  RotateCcw,
  Send,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AbntDocument, AbstractData } from '../types/document';
import type { LullyMessage } from '../utils/lullyAi';
import {
  LULLY_COOLDOWN_MS,
  MAX_LULLY_INPUT_CHARS,
  askLullyOffline,
} from '../utils/lullyAi';

interface LullyModalProps {
  document: AbntDocument;
  initialPrompt?: string;
  onClose: () => void;
  onApplyToSection: (sectionId: string, newText: string) => void;
  onApplyToAbstract: (patch: Partial<AbstractData>) => void;
}

interface ChatBubble extends LullyMessage {
  id: string;
  applyMode?: 'section' | 'abstract';
  targetSectionId?: string;
}

export function LullyModal({
  document: doc,
  initialPrompt,
  onClose,
  onApplyToSection,
  onApplyToAbstract,
}: LullyModalProps) {
  const [selectedSectionId, setSelectedSectionId] = useState(
    doc.sections[0]?.id ?? 'sec_intro',
  );
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [inCooldown, setInCooldown] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const initialSentRef = useRef(false);
  const cooldownTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current !== null) {
        window.clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const sendPrompt = useCallback(
    async (
      promptText: string,
      displayLabel: string,
      applyMode?: 'section' | 'abstract',
      targetSectionId?: string,
    ) => {
      setError('');
      setLoading(true);

      const userMsg: ChatBubble = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: displayLabel,
      };
      setMessages((prev) => [...prev, userMsg]);

      try {
        const reply = await askLullyOffline(doc, promptText, {
          applyMode,
          targetSectionId,
        });
        const botMsg: ChatBubble = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: reply,
          applyMode,
          targetSectionId,
        };
        setMessages((curr) => [...curr, botMsg]);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Erro ao conversar com a Lully.',
        );
      } finally {
        setLoading(false);
        setInCooldown(true);
        if (cooldownTimerRef.current !== null) {
          window.clearTimeout(cooldownTimerRef.current);
        }
        cooldownTimerRef.current = window.setTimeout(() => {
          setInCooldown(false);
        }, LULLY_COOLDOWN_MS);
      }
    },
    [doc],
  );

  useEffect(() => {
    const trimmed = initialPrompt?.trim();
    if (trimmed && !initialSentRef.current) {
      initialSentRef.current = true;
      void sendPrompt(trimmed, trimmed);
    }
  }, [initialPrompt, sendPrompt]);

  function handleQuickImprove() {
    const sec = doc.sections.find((s) => s.id === selectedSectionId);
    if (!sec) return;
    if (!sec.content.trim()) {
      setError(
        `A seção "${sec.title}" ainda está vazia. Escreva algumas anotações ou toque em "Dar ideias" para começar.`,
      );
      return;
    }
    void sendPrompt(
      `Melhorar "${sec.title}"`,
      `✨ Formalizar "${sec.title}"`,
      'section',
      sec.id,
    );
  }

  function handleQuickIdeas() {
    const sec = doc.sections.find((s) => s.id === selectedSectionId);
    if (!sec) return;
    void sendPrompt(
      `Ideias para começar ${sec.title}`,
      `💡 Modelo para "${sec.title}"`,
      'section',
      sec.id,
    );
  }

  function handleQuickAbstract() {
    void sendPrompt(
      'Gerar resumo ABNT',
      '📝 Gerar Resumo + Palavras-chave',
      'abstract',
    );
  }

  function handleApplyBubble(bubble: ChatBubble) {
    if (bubble.applyMode === 'section' && bubble.targetSectionId) {
      onApplyToSection(bubble.targetSectionId, bubble.text);
      setAppliedId(bubble.id);
      return;
    }

    if (bubble.applyMode === 'abstract') {
      const lines = bubble.text.split('\n');
      const kwLineIdx = lines.findIndex((l) =>
        /^palavras-chave\s*:/i.test(l.trim()),
      );
      let text = bubble.text;
      let keywords = '';
      if (kwLineIdx !== -1) {
        keywords = lines[kwLineIdx]
          .replace(/^palavras-chave\s*:\s*/i, '')
          .trim();
        text = lines.slice(0, kwLineIdx).join(' ').trim();
      }
      onApplyToAbstract({ enabled: true, text, keywords });
      setAppliedId(bubble.id);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (inCooldown || loading) return;
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');
    void sendPrompt(trimmed, trimmed);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F2937]/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Lully — Guia e Assistente ABNT"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-msg-in flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[var(--accent-border)] bg-white shadow-2xl sm:rounded-3xl safe-bottom">
        {/* Cabeçalho da Lully */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--accent-border)] bg-gradient-to-r from-[var(--accent-soft)] via-white to-[var(--accent-soft)] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="relative shrink-0">
              <img
                src="/mascot.png"
                alt="Lully"
                className="h-11 w-11 animate-bunny-idle rounded-2xl bg-white p-0.5 object-contain shadow-sm ring-1 ring-[var(--accent-border-strong)]"
              />
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-emerald-400"
              />
            </div>
            <div className="min-w-0">
              <h2 className="flex items-center gap-1.5 text-base font-extrabold text-[#1F2937]">
                <span>Lully</span>
                <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold text-white shadow-xs">
                  100% Offline 💖
                </span>
              </h2>
              <p className="truncate text-[11px] text-[#6B7280]">
                Criada pelo Welton • ajuda ABNT sem gastar nada
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                id="btn-lully-clear"
                onClick={() => {
                  setMessages([]);
                  setError('');
                }}
                title="Nova conversa"
                aria-label="Limpar conversa"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#6B7280] shadow-sm transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-mid)] active:scale-95"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              id="btn-close-lully"
              onClick={onClose}
              aria-label="Fechar Lully"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#6B7280] shadow-sm transition hover:text-[#1F2937] active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Ações rápidas */}
        <div className="space-y-2 border-b border-[var(--accent-border)] bg-[var(--canvas-bg)] px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-xs font-semibold text-[#6B7280]">
              Seção:
            </span>
            <select
              aria-label="Selecionar seção para a Lully"
              value={selectedSectionId}
              onChange={(e) => setSelectedSectionId(e.target.value)}
              className="input-abnt !min-h-[38px] !py-1 text-xs font-bold"
            >
              {doc.sections.map((s, idx) => (
                <option key={s.id} value={s.id}>
                  {idx + 1}. {s.title || `Seção ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={loading}
              onClick={handleQuickImprove}
              className="btn-soft !min-h-[36px] inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Formalizar seção</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleQuickAbstract}
              className="btn-soft !min-h-[36px] inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Gerar Resumo</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleQuickIdeas}
              className="btn-soft !min-h-[36px] inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Modelo pronto</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                const sec = doc.sections.find((s) => s.id === selectedSectionId);
                void sendPrompt(
                  'Analisar seção',
                  `🔍 Raio-X de "${sec?.title ?? 'Seção'}"`,
                  undefined,
                  sec?.id,
                );
              }}
              className="btn-soft !min-h-[36px] inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold"
            >
              <span>🔍 Raio-X</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                void sendPrompt('Quais conectivos posso usar?', '📚 Conectivos');
              }}
              className="btn-soft !min-h-[36px] inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold"
            >
              <span>📚 Conectivos</span>
            </button>
          </div>
        </div>

        {/* Mensagens */}
        <div className="flex-1 space-y-3.5 overflow-y-auto bg-gradient-to-b from-white to-[var(--canvas-bg)] p-4">
          {messages.length === 0 && (
            <div className="animate-celebrate flex flex-col items-center rounded-3xl border border-[var(--accent-border)] bg-white p-5 text-center shadow-xs">
              <img
                src="/mascot.png"
                alt="Lully"
                className="mb-2 h-16 w-16 animate-bunny-idle object-contain drop-shadow-sm"
              />
              <p className="text-sm font-extrabold text-[#1F2937]">
                Oi! Eu sou a Lully 💖
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                Funciono 100% no seu celular, sem precisar configurar nada!
                Toque num botão acima para formalizar seu texto, gerar o Resumo
                ABNT ou me pergunte qualquer dúvida.
              </p>
            </div>
          )}

          {messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="animate-msg-in flex justify-end">
                <div
                  style={{ backgroundColor: 'var(--accent)' }}
                  className="max-w-[85%] rounded-3xl rounded-br-md px-4 py-2.5 text-xs font-medium text-white shadow-sm"
                >
                  {msg.text}
                </div>
              </div>
            ) : (
              <div
                key={msg.id}
                className="animate-msg-in flex items-end gap-2"
              >
                <img
                  src="/mascot.png"
                  alt="Lully"
                  className="h-7 w-7 shrink-0 rounded-full border border-[var(--accent-border)] bg-white p-0.5 object-contain"
                />
                <div className="max-w-[85%] space-y-2 rounded-3xl rounded-bl-md border border-[var(--accent-border-strong)] bg-white p-3.5 text-xs leading-relaxed text-[#1F2937] shadow-sm">
                  <p className="whitespace-pre-line">{msg.text}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {msg.applyMode && (
                      <button
                        type="button"
                        onClick={() => handleApplyBubble(msg)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-border-strong)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-bold text-[var(--accent-mid)] transition hover:scale-105 active:scale-95"
                      >
                        <Check className="h-3 w-3" />
                        <span>
                          {appliedId === msg.id
                            ? 'Aplicado! 💖'
                            : msg.applyMode === 'abstract'
                              ? 'Aplicar no Resumo'
                              : 'Aplicar na seção'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(msg.text);
                        setCopiedId(msg.id);
                        setTimeout(() => setCopiedId(null), 2000);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F3F4F6] px-3 py-1 text-[11px] font-semibold text-[#4B5563] transition hover:bg-[#E5E7EB] active:scale-95"
                    >
                      <Copy className="h-3 w-3" />
                      <span>
                        {copiedId === msg.id ? 'Copiado!' : 'Copiar'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ),
          )}

          {loading && (
            <div className="animate-msg-in flex items-end gap-2">
              <img
                src="/mascot.png"
                alt="Lully"
                className="h-7 w-7 shrink-0 animate-bunny-wiggle rounded-full border border-[var(--accent-border)] bg-white p-0.5 object-contain"
              />
              <div className="flex items-center gap-1.5 rounded-3xl rounded-bl-md border border-[var(--accent-border-strong)] bg-white px-4 py-3 shadow-xs">
                <span
                  className="animate-typing-dot h-2 w-2 rounded-full bg-[var(--accent)]"
                  style={{ animationDelay: '0ms' }}
                />
                <span
                  className="animate-typing-dot h-2 w-2 rounded-full bg-[var(--accent)]"
                  style={{ animationDelay: '160ms' }}
                />
                <span
                  className="animate-typing-dot h-2 w-2 rounded-full bg-[var(--accent)]"
                  style={{ animationDelay: '320ms' }}
                />
              </div>
            </div>
          )}

          {error && (
            <p className="animate-msg-in rounded-2xl border border-red-100 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </p>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Caixa de texto caprichada */}
        <form
          onSubmit={handleFormSubmit}
          className="border-t border-[var(--accent-border)] bg-white p-3"
        >
          <div className="flex items-center gap-2">
            <input
              id="input-lully-chat"
              type="text"
              maxLength={MAX_LULLY_INPUT_CHARS}
              className="input-abnt !min-h-[46px] !rounded-full !bg-[var(--canvas-bg)] !px-4"
              placeholder="Pergunte sobre ABNT ou peça ajuda pra Lully..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              id="btn-send-lully"
              disabled={!input.trim() || loading || inCooldown}
              aria-label="Enviar mensagem para a Lully"
              className="btn-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          {input.length > 900 && (
            <p className="mt-1 text-right text-[10px] font-medium text-[#6B7280]">
              {input.length}/{MAX_LULLY_INPUT_CHARS} caracteres
            </p>
          )}
        </form>
      </div>
    </div>,
    document.body,
  );
}
