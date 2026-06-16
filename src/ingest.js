// Etapa de INGESTAO do pipeline RAG.
//
// 1. Le data/faq.md
// 2. Faz chunking simples por heading (cada secao "## ..." vira um chunk)
// 3. Gera embeddings com a funcao local deterministica (placeholder)
// 4. Salva store.json com a lista de { text, vector, meta }
//
// Em producao: substitua a funcao de embedding por um modelo real e o
// arquivo store.json por um banco vetorial (pgvector, Qdrant, etc.).

import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { embed } from './embeddings.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FAQ_PATH = join(__dirname, '..', 'data', 'faq.md');
const STORE_PATH = join(__dirname, '..', 'store.json');

// Chunking simples: separa o markdown por headings de nivel 2 (## Titulo).
// Cada secao vira um chunk com seu titulo no metadado.
function chunkByHeading(markdown) {
  const chunks = [];
  // Divide preservando o cabecalho de cada secao.
  const sections = markdown.split(/\n(?=##\s)/);

  for (const section of sections) {
    const trimmed = section.trim();
    if (!trimmed) continue;

    const lines = trimmed.split('\n');
    const headingLine = lines[0].replace(/^#+\s*/, '').trim();

    // Ignora o titulo de nivel 1 (# FAQ ...) que nao tem corpo proprio.
    if (lines[0].startsWith('## ')) {
      const body = lines.slice(1).join('\n').trim();
      if (body) {
        chunks.push({ title: headingLine, text: `${headingLine}. ${body}` });
      }
    }
  }

  return chunks;
}

async function main() {
  const markdown = await readFile(FAQ_PATH, 'utf8');
  const chunks = chunkByHeading(markdown);

  const store = chunks.map((chunk, index) => ({
    text: chunk.text,
    vector: embed(chunk.text),
    meta: {
      id: index,
      title: chunk.title,
      source: 'data/faq.md',
    },
  }));

  await writeFile(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');

  console.log(`Ingestao concluida: ${store.length} chunks salvos em store.json`);
  for (const item of store) {
    console.log(`  - [${item.meta.id}] ${item.meta.title}`);
  }
}

main().catch((error) => {
  console.error('Erro na ingestao:', error);
  process.exit(1);
});
