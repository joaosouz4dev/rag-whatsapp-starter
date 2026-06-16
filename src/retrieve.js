// Etapa de RETRIEVAL do pipeline RAG.
//
// Carrega store.json, vetoriza a query com a MESMA funcao de embedding usada
// na ingestao e retorna os top-k chunks por similaridade de cosseno, com score.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { embed, cosineSimilarity } from './embeddings.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STORE_PATH = join(__dirname, '..', 'store.json');

let cachedStore = null;

async function loadStore() {
  if (cachedStore) return cachedStore;
  try {
    const raw = await readFile(STORE_PATH, 'utf8');
    cachedStore = JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(
        'store.json nao encontrado. Rode "npm run ingest" antes de consultar.',
      );
    }
    throw error;
  }
  return cachedStore;
}

// Retorna os top-k chunks mais similares a query, ordenados por score desc.
// Cada item: { text, meta, score }.
export async function retrieve(query, k = 3) {
  const store = await loadStore();
  const queryVector = embed(query);

  const scored = store.map((item) => ({
    text: item.text,
    meta: item.meta,
    score: cosineSimilarity(queryVector, item.vector),
  }));

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}
