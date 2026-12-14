import {
  Check,
  Copy,
  KeyRound,
  Lightbulb,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AbntDocument, AbstractData } from '../types/document';
import type {
  LullyConfig,
  LullyMessage,
  LullyProvider,
} from '../utils/lullyAi';
import {
  DEFAULT_LULLY_MODELS,
  LULLY_COOLDOWN_MS,
  MAX_LULLY_INPUT_CHARS,
  askLully,
  loadLullyConfig,
  saveLullyConfig,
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
  const [config, setConfig] = useState<LullyConfig>(() => loadLullyConfig());
  const [showSettings, setShowSettings] = useState(
    () => !loadLullyConfig().apiKey.trim(),
  );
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
  const pendingPromptRef = useRef<string | null>(initialPrompt?.trim() || null);
  const cooldownTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const hasKey = Boolean(config.apiKey.trim());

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
      overrideConfig?: LullyConfig,
    ) => {
      const activeConfig = overrideConfig ?? config;
      if (!activeConfig.apiKey.trim()) {
        pendingPromptRef.current = promptText;
        setShowSettings(true);
        return;
      }
      setError('');
      setLoading(true);

      const userMsg: ChatBubble = {
        id: `u_${Date.now()}`,
        role: 'user',
        text: displayLabel,
      };
      setMessages((prev) => {
        const nextHistory = [...prev, userMsg];
        askLully(activeConfig, doc, promptText, nextHistory)
          .then((reply) => {
            const botMsg: ChatBubble = {
              id: `a_${Date.now()}`,
              role: 'assistant',
              text: reply,
              applyMode,
              targetSectionId,
            };
            setMessages((curr) => [...curr, botMsg]);
          })
          .catch((err) => {
            setError(
              err instanceof Error
                ? err.message
                : 'Erro ao conversar com a Lully.',
            );
          })
          .finally(() => {
            setLoading(false);
            setInCooldown(true);
            if (cooldownTimerRef.current !== null) {
              window.clearTimeout(cooldownTimerRef.current);
            }
            cooldownTimerRef.current = window.setTimeout(() => {
              setInCooldown(false);
            }, LULLY_COOLDOWN_MS);
          });
        return nextHistory;
      });
    },
    [config, doc],
  );

  useEffect(() => {
    if (pendingPromptRef.current && config.apiKey.trim()) {
      const p = pendingPromptRef.current;
      pendingPromptRef.current = null;
      void sendPrompt(p, p);
    }
  }, [config.apiKey, sendPrompt]);

  function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    saveLullyConfig(config);
    setError('');
    if (config.apiKey.trim()) {
      setShowSettings(false);
      if (pendingPromptRef.current) {
        const p = pendingPromptRef.current;
        pendingPromptRef.current = null;
        void sendPrompt(p, p, undefined, undefined, config);
      }
    }
  }

  function handleProviderChange(provider: LullyProvider) {
    const next: LullyConfig = {
      ...config,
      provider,
      model: DEFAULT_LULLY_MODELS[provider],
    };
    setConfig(next);
    saveLullyConfig(next);
  }

  function handleQuickImprove() {
    const sec = doc.sections.find((s) => s.id === selectedSectionId);
    if (!sec) return;
    if (!sec.content.trim()) {
      setError(
        `A seção "${sec.title}" ainda está vazia. Escreva algumas anotações ou peça ideias para começar.`,
      );
      return;
    }
    const prompt = `Reescreva e melhore o texto abaixo da seção "${sec.title}" para o padrão acadêmico formal ABNT (impessoal, 3ª pessoa, claro e coeso), mantendo todas as informações originais sem inventar dados. Retorne apenas o texto melhorado, sem comentários extras:\n\n${sec.content}`;
    void sendPrompt(
      prompt,
      `✨ Melhorar "${sec.title}"`,
      'section',
      sec.id,
    );
  }

  function handleQuickIdeas() {
    const sec = doc.sections.find((s) => s.id === selectedSectionId);
    if (!sec) return;
    const prompt = `Sugira de 3 a 4 tópicos curtos e práticos do que escrever na seção "${sec.title}" de um trabalho sobre "${doc.cover.title || 'este tema'}".`;
    void sendPrompt(prompt, `💡 Ideias para "${sec.title}"`);
  }

  function handleQuickAbstract() {
    const prompt = `Com base no título e nas seções preenchidas do trabalho, escreva um RESUMO acadêmico ABNT em parágrafo único (entre 100 e 200 palavras) e, na última linha, liste 3 a 5 palavras-chave no formato "Palavras-chave: Palavra 1. Palavra 2. Palavra 3."`;
    void sendPrompt(prompt, '📝 Gerar Resumo + Palavras-chave', 'abstract');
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
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput('');
    void sendPrompt(trimmed, trimmed);
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1F2937]/45 p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Lully — Assistente Acadêmica"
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
                  Sua IA 💖
                </span>
              </h2>
              <p className="truncate text-[11px] text-[#6B7280]">
                {hasKey
                  ? `Online (${config.provider === 'gemini' ? 'Gemini' : 'OpenAI'}) • usa seus tokens`
                  : 'Configure sua chave gratuita para conversar'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {messages.length > 0 && !showSettings && (
              <button
                type="button"
                id="btn-lully-clear"
                onClick={() => {
                  setMessages([]);
                  setError('');
                }}
                title="Nova conversa (economiza tokens)"
                aria-label="Limpar conversa"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#6B7280] shadow-sm transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent-mid)] active:scale-95"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              id="btn-lully-settings"
              onClick={() => setShowSettings((v) => !v)}
              aria-label="Configurar chave de API da Lully"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[var(--accent-mid)] shadow-sm transition hover:bg-[var(--accent-soft)] active:scale-95"
            >
              <Settings className="h-4 w-4" />
            </button>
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

        {/* Painel de Configuração (BYOK — tokens do próprio usuário) */}
        {showSettings ? (
          <form
            onSubmit={handleSaveConfig}
            className="space-y-4 overflow-y-auto p-5"
          >
            <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--canvas-bg)] p-3.5 text-xs leading-relaxed text-[#374151]">
              <p className="font-bold text-[var(--accent-deep)]">
                Como funciona a Lully? 💖
              </p>
              <p className="mt-1">
                A Lully usa a <strong>sua própria chave de API</strong> (salva
                apenas no seu celular) e consome somente os seus próprios tokens
                ou cota gratuita.
              </p>
              <p className="mt-1.5 text-[11px] text-[#6B7280]">
                Dica: no Google AI Studio a chave gratuita já tem limite diário
                automático, sem risco de cobrança surpresa.
              </p>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#6B7280]">
                Provedor de IA
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleProviderChange('gemini')}
                  className={`min-h-[46px] rounded-2xl border px-3 py-2 text-left text-xs font-bold transition ${
                    config.provider === 'gemini'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                      : 'border-[var(--accent-border)] bg-white text-[#374151]'
                  }`}
                >
                  Google Gemini
                  <span className="block text-[10px] font-normal opacity-80">
                    Tem plano gratuito (aistudio)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleProviderChange('openai')}
                  className={`min-h-[46px] rounded-2xl border px-3 py-2 text-left text-xs font-bold transition ${
                    config.provider === 'openai'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-deep)]'
                      : 'border-[var(--accent-border)] bg-white text-[#374151]'
                  }`}
                >
                  OpenAI (ChatGPT)
                  <span className="block text-[10px] font-normal opacity-80">
                    gpt-4o-mini
                  </span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="input-lully-key"
                className="mb-1.5 block text-xs font-bold text-[#1F2937]"
              >
                Sua Chave de API (
                {config.provider === 'gemini' ? 'Gemini' : 'OpenAI'})
              </label>
              <input
                id="input-lully-key"
                type="password"
                className="input-abnt"
                placeholder={
                  config.provider === 'gemini' ? 'AIzaSy...' : 'sk-...'
                }
                value={config.apiKey}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, apiKey: e.target.value }))
                }
              />
            </div>

            <button
              type="submit"
              id="btn-save-lully-key"
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold"
            >
              <KeyRound className="h-4 w-4" />
              <span>Salvar Chave no Aparelho</span>
            </button>
          </form>
        ) : (
          <>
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
                  <span>Melhorar seção</span>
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
                  <span>Dar ideias</span>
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
                    Posso revisar seus textos na ABNT, gerar o Resumo ou tirar
                    qualquer dúvida sobre seu trabalho!
                  </p>
                </div>
              )}

              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div
                    key={msg.id}
                    className="animate-msg-in flex justify-end"
                  >
                    <div
                      style={{
                        background:
                          'linear-gradient(135deg, var(--accent), var(--accent-hover))',
                      }}
                      className="max-w-[84%] whitespace-pre-wrap rounded-3xl rounded-tr-md px-4 py-2.5 text-xs font-medium leading-relaxed text-white shadow-sm"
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
                      className="mb-1 h-7 w-7 shrink-0 rounded-full border border-[var(--accent-border)] bg-white p-0.5 object-contain shadow-xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="max-w-[95%] whitespace-pre-wrap rounded-3xl rounded-bl-md border border-[var(--accent-border-strong)] bg-white px-4 py-3 text-xs leading-relaxed text-[#1F2937] shadow-sm">
                        {msg.text}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-1">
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
              onSubmit={(e) => {
                if (inCooldown) {
                  e.preventDefault();
                  return;
                }
                handleFormSubmit(e);
              }}
              className="border-t border-[var(--accent-border)] bg-white p-3"
            >
              <div className="flex items-center gap-2">
                <input
                  id="input-lully-chat"
                  type="text"
                  maxLength={MAX_LULLY_INPUT_CHARS}
                  className="input-abnt !min-h-[46px] !rounded-full !bg-[var(--canvas-bg)] !px-4"
                  placeholder="Converse ou peça ajuda pra Lully..."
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
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
