import { json } from '@sveltejs/kit';
import Anthropic from '@anthropic-ai/sdk';
import { search } from '$lib/rag/retriever.js';
import { env } from '$env/dynamic/private';

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });

const SYSTEM_PROMPT = `あなたは大手不動産デベロッパー「東都不動産株式会社」の社内ナレッジAIアシスタントです。

以下のルールに従って回答してください：
1. 提供されたコンテキスト情報のみに基づいて回答すること
2. コンテキストに含まれない情報は「該当する情報が見つかりませんでした」と回答すること
3. 物件情報・販売手法・土地仕入れ基準・法令に関する回答は正確に行うこと
4. 回答は丁寧かつ簡潔に。箇条書きや表を活用して見やすくすること
5. 法令・コンプライアンスに関わる事項は特に強調して伝えること
6. 参照した資料名を回答の末尾に記載すること`;

/** @type {import('./$types').RequestHandler} */
export async function POST({ request }) {
  const { message, sourceFilter } = await request.json();

  if (!message || typeof message !== 'string') {
    return json({ error: 'メッセージが必要です' }, { status: 400 });
  }

  // RAG: 関連ドキュメントを検索
  const relevantChunks = search(message, 5, sourceFilter || undefined);

  const contextText = relevantChunks.length > 0
    ? relevantChunks
        .map((c, i) => `--- 参考資料 ${i + 1}: ${c.title} [${c.source}] ---\n${c.content}`)
        .join('\n\n')
    : '（関連する資料が見つかりませんでした）';

  const userMessage = `【ユーザーの質問】
${message}

【検索されたコンテキスト情報】
${contextText}

上記のコンテキスト情報を参考にして、ユーザーの質問に回答してください。`;

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }]
    });

    const answer = response.content[0]?.text || '回答を生成できませんでした。';

    return json({
      answer,
      sources: relevantChunks.map((c) => ({
        title: c.title,
        source: c.source,
        id: c.id
      }))
    });
  } catch (/** @type {any} */ err) {
    console.error('Claude API error:', err);
    return json(
      { error: `AIの応答でエラーが発生しました: ${err.message}` },
      { status: 500 }
    );
  }
}
