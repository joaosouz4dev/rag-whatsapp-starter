// Etapa de GERACAO do pipeline RAG, com grounding e guardrail.
//
// Fluxo:
//   1. Le a pergunta via argv
//   2. Recupera os top-k chunks (retrieve)
//   3. Aplica o GUARDRAIL de similaridade: se o melhor score < SIMILARITY_THRESHOLD,
//      responde com o fallback "nao sei" SEM chamar o modelo (evita alucinacao)
//   4. Caso contrario, monta um prompt com os chunks recuperados e chama a
//      Anthropic Messages API, instruindo a responder SOMENTE com base no contexto
//   5. Imprime a resposta e as fontes
//
// Uso: npm run ask -- "qual o prazo de entrega?"

import 'dotenv/config';
import Anthropic from '@anthropic-ai/sdk';
import { retrieve } from './retrieve.js';

// Limiar de similaridade de cosseno. Abaixo disso consideramos que a base nao
// cobre a pergunta e acionamos o fallback em vez de arriscar uma alucinacao.
// Ajuste conforme a sua funcao de embedding e os seus dados.
const SIMILARITY_THRESHOLD = 0.1;
const TOP_K = 3;
const MODEL = 'claude-haiku-4-5-20251001';

const FALLBACK_MESSAGE =
  'Nao sei responder isso com base nas informacoes que tenho aqui. ' +
  'Vou te transferir para um atendente humano.';

function buildPrompt(question, chunks) {
  const context = chunks
    .map((chunk, index) => `[Fonte ${index + 1} - ${chunk.meta.title}]\n${chunk.text}`)
    .join('\n\n');

  return (
    `Voce e um assistente de atendimento ao cliente no WhatsApp.\n` +
    `Responda a pergunta do cliente usando SOMENTE o contexto abaixo.\n` +
    `Se a resposta nao estiver no contexto, diga que nao sabe e ofereca transferir ` +
    `para um atendente. Nao invente informacoes. Seja breve e cordial.\n\n` +
    `=== CONTEXTO ===\n${context}\n\n` +
    `=== PERGUNTA ===\n${question}`
  );
}

async function generate(question, chunks) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY nao definida. Copie .env.example para .env e preencha a chave.',
    );
  }

  const client = new Anthropic({ apiKey });

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 512,
    system:
      'Voce responde apenas com base no contexto fornecido. ' +
      'Se a informacao nao estiver no contexto, admita que nao sabe.',
    messages: [{ role: 'user', content: buildPrompt(question, chunks) }],
  });

  return response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

function printSources(chunks) {
  console.log('\nFontes:');
  for (const chunk of chunks) {
    console.log(`  - ${chunk.meta.title} (${chunk.meta.source}) score=${chunk.score.toFixed(3)}`);
  }
}

async function main() {
  const question = process.argv.slice(2).join(' ').trim();
  if (!question) {
    console.error('Uso: npm run ask -- "sua pergunta aqui"');
    process.exit(1);
  }

  const chunks = await retrieve(question, TOP_K);
  const bestScore = chunks.length > 0 ? chunks[0].score : 0;

  // GUARDRAIL: similaridade baixa -> fallback "nao sei" sem chamar o modelo.
  if (bestScore < SIMILARITY_THRESHOLD) {
    console.log(FALLBACK_MESSAGE);
    console.log(`\n(guardrail acionado: melhor score ${bestScore.toFixed(3)} < limiar ${SIMILARITY_THRESHOLD})`);
    return;
  }

  const answer = await generate(question, chunks);
  console.log(answer);
  printSources(chunks);
}

main().catch((error) => {
  console.error('Erro ao responder:', error.message);
  process.exit(1);
});
