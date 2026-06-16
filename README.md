# rag-whatsapp-starter

Exemplo minimo de um pipeline RAG (Retrieval-Augmented Generation) para atendimento no WhatsApp, em Node.js (ESM). Acompanha o artigo [RAG para atendimento no WhatsApp](https://joaovictorsouza.dev/blog/rag-atendimento-whatsapp-producao).

## O que e

RAG e uma tecnica em que, antes de gerar a resposta, o sistema **recupera** trechos relevantes de uma base de conhecimento e os entrega como contexto para o modelo de linguagem. Em vez de o modelo responder "de cabeca" (e arriscar alucinar), ele responde **ancorado** (grounding) nos documentos da sua empresa: FAQ, politicas, catalogo.

Para atendimento no WhatsApp isso significa respostas mais precisas, atualizaveis sem retreinar nada e com uma trava clara: quando a base nao cobre a pergunta, o bot admite que nao sabe e transfere para um humano.

Este repositorio e didatico e prioriza clareza sobre completude. A funcao de embedding e um placeholder local (veja a secao Guardrails e a nota do artigo).

## Pipeline

```
ingestao -> chunking -> embeddings -> retrieval -> geracao (grounding + guardrail)
```

1. **Ingestao**: le a base de conhecimento (`data/faq.md`).
2. **Chunking**: quebra o documento em pedacos pequenos. Aqui, um chunk por secao (`## Titulo`).
3. **Embeddings**: transforma cada chunk em um vetor numerico. Neste exemplo usamos uma funcao local e deterministica (bag-of-words com hashing vetorial). Em producao, troque por um modelo de embeddings real.
4. **Retrieval**: vetoriza a pergunta com a mesma funcao e busca os top-k chunks mais parecidos por similaridade de cosseno.
5. **Geracao**: monta um prompt com os chunks recuperados e chama a Anthropic Messages API, instruindo o modelo a responder **somente** com base no contexto.

Arquivos principais:

- `data/faq.md` - base de conhecimento de exemplo (e-commerce ficticio).
- `src/embeddings.js` - funcao de embedding local e similaridade de cosseno.
- `src/ingest.js` - ingestao, chunking e geracao do `store.json`.
- `src/retrieve.js` - busca top-k por similaridade.
- `src/ask.js` - guardrail, montagem do prompt e chamada ao modelo.

## Como rodar

Pre-requisitos: Node.js 18+.

```bash
# 1. Instalar dependencias
npm install

# 2. Configurar a chave da Anthropic (apenas para a etapa de geracao)
cp .env.example .env
# edite .env e preencha ANTHROPIC_API_KEY

# 3. Ingerir a base (gera store.json)
npm run ingest

# 4. Perguntar
npm run ask -- "qual o prazo de entrega?"
npm run ask -- "como faco para trocar um produto?"
npm run ask -- "qual a capital da franca?"   # fora da base: cai no fallback "nao sei"
```

A etapa de ingestao (`npm run ingest`) nao consome a API: ela so depende da funcao local de embedding. A chave da Anthropic e usada apenas na geracao (`npm run ask`), e mesmo assim **apenas** quando o guardrail libera a chamada.

## Guardrails contra alucinacao

O risco central de um bot de atendimento e responder com confianca algo que nao esta na base. Duas travas reduzem isso:

### 1. Threshold de similaridade

Antes de chamar o modelo, `src/ask.js` olha o **melhor score** entre os chunks recuperados. Se ele ficar abaixo de `SIMILARITY_THRESHOLD`, entendemos que a base nao cobre a pergunta e **nem chamamos o modelo** (economiza custo e elimina a chance de alucinar sobre algo que nao temos).

### 2. Fallback "nao sei"

Quando o threshold nao e atingido, o bot responde com uma mensagem honesta e oferece transferencia para um atendente humano, em vez de improvisar:

> Nao sei responder isso com base nas informacoes que tenho aqui. Vou te transferir para um atendente humano.

Alem disso, o prompt e o system instruem o modelo a responder **somente** com base no contexto e a admitir quando nao souber. Threshold e prompt atuam juntos: o threshold barra o que nem deveria chegar ao modelo; o prompt segura o resto.

Ajuste `SIMILARITY_THRESHOLD` (em `src/ask.js`) conforme a sua funcao de embedding e os seus dados reais. O valor padrao foi calibrado para o embedding placeholder deste exemplo.

## Nota do artigo

Este starter usa uma funcao de embedding **local, simples e deterministica** (bag-of-words com hashing vetorial) so para deixar o pipeline rodando sem dependencias externas nem custo. Ela ignora semantica, sinonimos e ordem das palavras, entao a qualidade do retrieval e limitada.

Em producao, substitua `src/embeddings.js` por um modelo de embeddings de verdade e o `store.json` por um banco vetorial (pgvector, Qdrant, etc.). O artigo [RAG para atendimento no WhatsApp](https://joaovictorsouza.dev/blog/rag-atendimento-whatsapp-producao) discute essa evolucao, a calibracao do threshold e a integracao com a camada de mensagens do WhatsApp.

## Licenca

MIT - João Victor Souza.
