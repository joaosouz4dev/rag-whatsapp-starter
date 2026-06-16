// Funcao de embedding LOCAL, simples e deterministica (placeholder didatico).
//
// Estrategia: bag-of-words com hashing vetorial (hashing trick). Cada token e
// mapeado para uma posicao de um vetor de dimensao fixa via hash, e o vetor
// final e normalizado (L2). Isso permite comparar textos por similaridade de
// cosseno sem nenhuma dependencia externa.
//
// IMPORTANTE: em producao, troque esta funcao por um modelo de embeddings real
// (por exemplo, um endpoint de embeddings de um provedor, ou um modelo local
// como sentence-transformers). Hashing de bag-of-words ignora semantica,
// sinonimos e ordem das palavras, servindo apenas para demonstrar o pipeline.

export const EMBEDDING_DIM = 512;

// Tokenizacao simples: minusculas, remove acentos e separa por nao-alfanumericos.
export function tokenize(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove diacriticos (marcas de combinacao)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 1);
}

// Hash deterministico (FNV-1a 32 bits) de uma string para um inteiro nao negativo.
function hashToken(token) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i);
    // multiplicacao FNV mantida em 32 bits
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // converte para inteiro nao negativo
}

// Gera o vetor de embedding (denso, normalizado) para um texto.
export function embed(text) {
  const vector = new Array(EMBEDDING_DIM).fill(0);
  const tokens = tokenize(text);

  for (const token of tokens) {
    const index = hashToken(token) % EMBEDDING_DIM;
    vector[index] += 1;
  }

  // Normalizacao L2 para que a similaridade de cosseno seja estavel.
  let norm = 0;
  for (const value of vector) norm += value * value;
  norm = Math.sqrt(norm);

  if (norm === 0) return vector;
  return vector.map((value) => value / norm);
}

// Similaridade de cosseno entre dois vetores ja normalizados (ou nao).
export function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
