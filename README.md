# Formatta 🌸

Aplicação web mobile-first (**PWA**) feita para gerar relatórios, trabalhos acadêmicos e apresentações rigorosamente formatados nas normas **ABNT (NBR 14724 / NBR 6023)**, **100% client-side e offline**, sem depender de APIs externas ou inteligência artificial.

---

## ✨ Principais Funcionalidades

### 1. Capa & Folha de Rosto Automáticas
- **Modelos prontos:** *Relatório de Aula Prática*, *Trabalho Acadêmico* e *Resenha / Fichamento* (preenchem automaticamente a nota da Folha de Rosto).
- **Trabalho em grupo:** Adição de múltiplas autoras com ordenação alfabética automática.
- **Reutilização inteligente:** Instituição, curso/disciplina, autoras e cidade ficam salvos no aparelho para os próximos trabalhos.
- **3 temas pastel em 1 toque:** *Rosa Algodão-Doce*, *Rosa Pastel* e *Lilás Rosado*, com fundo animado suave.

### 2. Escrita Simples (Zero Código ou Markdown)
- **Resumo e Palavras-chave (opcional):** Página dedicada antes do Sumário.
- **Seções sanfona pré-montadas:** *1. Introdução*, *2. Metodologia*, *3. Resultados e Discussão* e *4. Conclusão*, com criação de subseções, novas seções e reordenação por setas.
- **Botões rápidos por seção:**
  - **+ Foto / Print** (com compressão automática via Canvas + numeração `Figura 1 – ...`) e suporte a **colar prints direto no texto (`Ctrl+V`)**.
  - **+ Tabela** (colando direto do Excel/CSV no padrão ABNT/IBGE com laterais abertas).
  - **+ Citação Longa** (recuo de `4 cm`, fonte `10 pt`, espaçamento simples e sem aspas).
  - **+ Citar Autor** (citação indireta ou citação direta curta com aspas).
  - **+ Referência Bibliográfica** (ordem alfabética, sugestão automática de autor pelo link, data de acesso e banco de *Favoritas*).
- **Ferramentas de revisão:** Linter ABNT determinístico (`10ml` → `10 mL`, `25ºC` → `25 °C`, pontuação), **Buscar / Trocar**, **Meta de páginas/palavras**, **Ideias para começar**, **Anexos (`ANEXO A`, `B`...)** e botão **Desfazer** ao excluir itens.

### 3. Exportação 100% Offline
- **PDF ABNT (`pdfmake`):** Papel A4, margens `3/3/2/2 cm`, fonte `12 pt` (Arial ou Times New Roman embutidas offline), entrelinha `1,5`, recuo `1,25 cm`, **Lista de Ilustrações/Tabelas opcional**, **Sumário sincronizado** e paginação no canto superior direito a partir da Introdução. Inclui **Prévia Real Paginada** com zoom e compartilhamento direto.
- **Slides de Apresentação (`.pptx` via `pptxgenjs`):** Converte o relatório em slides widescreen `16:9` com tópicos curtos, layout automático de 2 colunas para figuras/tabelas, 3 paletas de cores, **Notas do Apresentador ("Cola")** em cada slide e **Modo Ensaiar Apresentação** em tela cheia com cronômetro.
- **Word Editável (`.docx` via `docx`):** Gera arquivo `.docx` já formatado nas normas ABNT.
- **Múltiplos Trabalhos & Backup:** Gerenciador local (`IndexedDB`) para alternar, duplicar relatórios anteriores e exportar/restaurar cópias de segurança `.formatta`.

---

## 🛠️ Tecnologias

- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS v4**
- **`pdfmake`** + **`pdfjs-dist`** (geração e pré-visualização offline de PDF)
- **`pptxgenjs`** (geração offline de slides `.pptx`)
- **`docx`** (geração offline de documentos Word `.docx`)
- **`vite-plugin-pwa`** (Service Worker e manifesto instalável)
- **Vitest** (testes unitários)

---

## 🚀 Como rodar localmente

```bash
# Instalar dependências
npm install

# Rodar em modo desenvolvimento
npm run dev

# Rodar testes unitários
npx vitest run

# Gerar build de produção (PWA)
npm run build
```
