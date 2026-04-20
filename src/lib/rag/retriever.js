import properties from '../data/properties.json';
import sales from '../data/sales.json';
import land from '../data/land.json';
import regulations from '../data/regulations.json';

/**
 * ドキュメントをチャンクに分割して検索可能なインデックスを構築する
 * シンプルな TF-IDF ベースの検索（プロトタイプ用）
 */

/** @typedef {{ id: string, source: string, title: string, content: string, metadata: Record<string, string> }} Chunk */

/** @type {Chunk[]} */
let chunks = [];

/** @type {Map<string, number>} */
let idfCache = new Map();

function buildChunks() {
  if (chunks.length > 0) return;

  // 物件情報をチャンク化
  for (const p of properties) {
    const specText = Object.entries(p.specifications)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');

    chunks.push({
      id: p.id,
      source: 'property',
      title: `${p.name}（${p.status}）`,
      content: [
        `物件名: ${p.name}`,
        `カテゴリ: ${p.category}`,
        `販売状況: ${p.status}`,
        `説明: ${p.description}`,
        `概要:\n${specText}`,
        `セールスポイント: ${p.selling_points.join('、')}`,
        `ターゲット: ${p.target_customers.join('、')}`,
        `備考: ${p.notes}`
      ].join('\n'),
      metadata: { category: p.category, status: p.status }
    });
  }

  // 販売マニュアルをセクション単位でチャンク化
  for (const s of sales) {
    for (const sec of s.sections) {
      chunks.push({
        id: `${s.id}_${sec.heading}`,
        source: 'sales',
        title: `${s.title} — ${sec.heading}`,
        content: `マニュアル: ${s.title}\nセクション: ${sec.heading}\n\n${sec.content}`,
        metadata: { manual_id: s.id }
      });
    }
  }

  // 土地仕入れをセクション単位でチャンク化
  for (const l of land) {
    for (const sec of l.sections) {
      chunks.push({
        id: `${l.id}_${sec.heading}`,
        source: 'land',
        title: `${l.title} — ${sec.heading}`,
        content: `マニュアル: ${l.title}\nセクション: ${sec.heading}\n\n${sec.content}`,
        metadata: { manual_id: l.id }
      });
    }
  }

  // 社内規定をセクション単位でチャンク化
  for (const r of regulations) {
    for (const s of r.sections) {
      chunks.push({
        id: `${r.id}_${s.heading}`,
        source: 'regulation',
        title: `${r.title} — ${s.heading}`,
        content: `規定: ${r.title}（${r.category}）\n版: ${r.revision}\nセクション: ${s.heading}\n\n${s.content}`,
        metadata: { regulation_id: r.id, category: r.category }
      });
    }
  }

  // IDF を計算
  buildIdf();
}

/**
 * 日本語テキストを n-gram トークンに分割
 * @param {string} text
 * @returns {string[]}
 */
function tokenize(text) {
  const normalized = text.toLowerCase().replace(/[、。・（）()「」【】\n\r\t]/g, ' ');
  const tokens = [];

  const words = normalized.split(/\s+/).filter((w) => w.length > 0);
  for (const w of words) {
    tokens.push(w);
    if (/[\u3000-\u9fff]/.test(w)) {
      for (let i = 0; i < w.length - 1; i++) {
        tokens.push(w.slice(i, i + 2));
      }
      if (w.length >= 3) {
        for (let i = 0; i < w.length - 2; i++) {
          tokens.push(w.slice(i, i + 3));
        }
      }
    }
  }
  return tokens;
}

/**
 * トークンの出現頻度を計算
 * @param {string[]} tokens
 * @returns {Map<string, number>}
 */
function termFrequency(tokens) {
  /** @type {Map<string, number>} */
  const tf = new Map();
  for (const t of tokens) {
    tf.set(t, (tf.get(t) || 0) + 1);
  }
  const max = Math.max(...tf.values(), 1);
  for (const [k, v] of tf) {
    tf.set(k, v / max);
  }
  return tf;
}

function buildIdf() {
  /** @type {Map<string, number>} */
  const docFreq = new Map();
  const N = chunks.length;

  for (const chunk of chunks) {
    const tokens = new Set(tokenize(chunk.content));
    for (const t of tokens) {
      docFreq.set(t, (docFreq.get(t) || 0) + 1);
    }
  }

  idfCache = new Map();
  for (const [term, df] of docFreq) {
    idfCache.set(term, Math.log((N + 1) / (df + 1)) + 1);
  }
}

/**
 * クエリに対して関連度の高いチャンクを返す
 * @param {string} query
 * @param {number} topK
 * @param {string} [sourceFilter] - 'property' | 'sales' | 'land' | 'regulation' | undefined
 * @returns {Chunk[]}
 */
export function search(query, topK = 5, sourceFilter = undefined) {
  buildChunks();

  const queryTokens = tokenize(query);
  const queryTf = termFrequency(queryTokens);

  /** @type {{ chunk: Chunk, score: number }[]} */
  const scored = [];

  for (const chunk of chunks) {
    if (sourceFilter && chunk.source !== sourceFilter) continue;

    const docTokens = tokenize(chunk.content);
    const docTf = termFrequency(docTokens);

    let score = 0;
    for (const [term, qWeight] of queryTf) {
      const dWeight = docTf.get(term) || 0;
      const idf = idfCache.get(term) || 1;
      score += qWeight * dWeight * idf * idf;
    }

    if (score > 0) {
      scored.push({ chunk, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).map((s) => s.chunk);
}

/**
 * 全データソースの概要を返す（UI用）
 */
export function getDataSummary() {
  buildChunks();
  return {
    properties: properties.length,
    sales: sales.length,
    land: land.length,
    regulations: regulations.length,
    totalChunks: chunks.length
  };
}
