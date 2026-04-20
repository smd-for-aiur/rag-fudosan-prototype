<script>
  let message = $state('');
  let sourceFilter = $state('');
  let chatHistory = $state([]);
  let loading = $state(false);

  const sourceLabels = {
    '': 'すべて',
    property: '物件情報',
    sales: '販売マニュアル',
    land: '土地仕入れ',
    regulation: '社内規定'
  };

  const exampleQuestions = [
    '品川エリアの販売中マンションの概要を教えて',
    '住宅ローンの提携金融機関と金利は？',
    '土地仕入れの評価基準を教えて',
    'クーリングオフ制度について教えて',
    '近隣説明会の進め方は？',
    '初回接客の流れを教えて'
  ];

  async function sendMessage() {
    const text = message.trim();
    if (!text || loading) return;

    chatHistory = [...chatHistory, { role: 'user', content: text }];
    message = '';
    loading = true;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, sourceFilter: sourceFilter || undefined })
      });
      const data = await res.json();

      if (data.error) {
        chatHistory = [...chatHistory, { role: 'error', content: data.error }];
      } else {
        chatHistory = [
          ...chatHistory,
          { role: 'assistant', content: data.answer, sources: data.sources }
        ];
      }
    } catch {
      chatHistory = [
        ...chatHistory,
        { role: 'error', content: '通信エラーが発生しました。再度お試しください。' }
      ];
    } finally {
      loading = false;
    }
  }

  function handleKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  function askExample(q) {
    message = q;
    sendMessage();
  }

  function resetChat() {
    chatHistory = [];
    message = '';
  }

  function getSourceLabel(source) {
    const labels = { property: '物件', sales: '販売', land: '仕入れ', regulation: '規定' };
    return labels[source] || source;
  }

  function getSourceColor(source) {
    const colors = { property: '#2563eb', sales: '#059669', land: '#9333ea', regulation: '#d97706' };
    return colors[source] || '#6b7280';
  }
</script>

<div class="app">
  <header>
    <div class="header-inner">
      <button class="logo" onclick={resetChat}>
        <div class="logo-icon">不</div>
        <div>
          <h1>不動産ナレッジ AI</h1>
          <p class="subtitle">東都不動産株式会社 — RAG プロトタイプ</p>
        </div>
      </button>
      <div class="filter">
        <label for="source-filter">検索対象:</label>
        <select id="source-filter" bind:value={sourceFilter}>
          {#each Object.entries(sourceLabels) as [value, label]}
            <option {value}>{label}</option>
          {/each}
        </select>
      </div>
    </div>
  </header>

  <main>
    <div class="chat-container">
      {#if chatHistory.length === 0}
        <div class="welcome">
          <h2>不動産に関する質問をどうぞ</h2>
          <p>物件情報・販売マニュアル・土地仕入れ基準・社内規定から、AIが関連情報を検索して回答します。</p>

          <div class="data-badges">
            <span class="badge blue">物件 5件</span>
            <span class="badge green">販売マニュアル 2件</span>
            <span class="badge purple">土地仕入れ 2件</span>
            <span class="badge orange">社内規定 3件</span>
          </div>

          <div class="examples">
            <p class="examples-label">質問の例:</p>
            <div class="example-grid">
              {#each exampleQuestions as q}
                <button class="example-btn" onclick={() => askExample(q)}>{q}</button>
              {/each}
            </div>
          </div>
        </div>
      {/if}

      <div class="messages">
        {#each chatHistory as msg}
          <div class="message {msg.role}">
            {#if msg.role === 'user'}
              <div class="message-header">
                <span class="avatar user-avatar">Q</span>
                <span class="label">あなた</span>
              </div>
              <div class="message-body">{msg.content}</div>
            {:else if msg.role === 'assistant'}
              <div class="message-header">
                <span class="avatar ai-avatar">AI</span>
                <span class="label">不動産ナレッジ AI</span>
              </div>
              <div class="message-body">{@html formatAnswer(msg.content)}</div>
              {#if msg.sources?.length > 0}
                <div class="sources">
                  <span class="sources-label">参照資料:</span>
                  {#each msg.sources as src}
                    <span class="source-tag" style="border-color: {getSourceColor(src.source)}">
                      <span class="source-dot" style="background: {getSourceColor(src.source)}"
                      ></span>
                      {getSourceLabel(src.source)} | {src.title}
                    </span>
                  {/each}
                </div>
              {/if}
            {:else}
              <div class="message-body error-body">{msg.content}</div>
            {/if}
          </div>
        {/each}

        {#if loading}
          <div class="message assistant">
            <div class="message-header">
              <span class="avatar ai-avatar">AI</span>
              <span class="label">不動産ナレッジ AI</span>
            </div>
            <div class="message-body loading-dots">
              <span></span><span></span><span></span>
            </div>
          </div>
        {/if}
      </div>
    </div>
  </main>

  <footer>
    <div class="input-area">
      <textarea
        bind:value={message}
        onkeydown={handleKeydown}
        placeholder="不動産に関する質問を入力してください..."
        rows="1"
        disabled={loading}
      ></textarea>
      <button class="send-btn" onclick={sendMessage} disabled={loading || !message.trim()}>
        送信
      </button>
    </div>
    <p class="disclaimer">
      ※ これはRAGプロトタイプです。回答はダミーデータに基づいており、実際の物件情報とは異なります。
    </p>
  </footer>
</div>

<script module>
  /**
   * @param {string} text
   * @returns {string}
   */
  export function formatAnswer(text) {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  }
</script>

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100vh;
    max-width: 900px;
    margin: 0 auto;
  }

  header {
    background: #0f172a;
    color: white;
    padding: 16px 24px;
    border-radius: 0 0 16px 16px;
  }
  .header-inner {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 12px;
  }
  .logo {
    display: flex;
    align-items: center;
    gap: 12px;
    background: none;
    border: none;
    color: inherit;
    cursor: pointer;
    text-align: left;
    padding: 0;
  }
  .logo-icon {
    width: 44px;
    height: 44px;
    background: linear-gradient(135deg, #0ea5e9, #6366f1);
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    font-weight: 700;
  }
  h1 {
    font-size: 20px;
    font-weight: 700;
  }
  .subtitle {
    font-size: 12px;
    opacity: 0.7;
  }
  .filter {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
  }
  .filter select {
    padding: 6px 12px;
    border-radius: 8px;
    border: 1px solid #444;
    background: #1e293b;
    color: white;
    font-size: 14px;
  }

  main {
    flex: 1;
    overflow-y: auto;
    padding: 24px;
  }

  .welcome {
    text-align: center;
    padding: 40px 20px;
  }
  .welcome h2 {
    font-size: 24px;
    margin-bottom: 8px;
    color: #0f172a;
  }
  .welcome p {
    color: #6b7280;
    margin-bottom: 20px;
  }
  .data-badges {
    display: flex;
    justify-content: center;
    gap: 10px;
    margin-bottom: 32px;
    flex-wrap: wrap;
  }
  .badge {
    padding: 4px 14px;
    border-radius: 20px;
    font-size: 13px;
    font-weight: 500;
  }
  .badge.blue {
    background: #dbeafe;
    color: #1d4ed8;
  }
  .badge.green {
    background: #d1fae5;
    color: #047857;
  }
  .badge.purple {
    background: #ede9fe;
    color: #7c3aed;
  }
  .badge.orange {
    background: #fef3c7;
    color: #b45309;
  }

  .examples-label {
    font-size: 14px;
    color: #9ca3af;
    margin-bottom: 12px;
  }
  .example-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 10px;
    max-width: 640px;
    margin: 0 auto;
  }
  .example-btn {
    padding: 12px 16px;
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 10px;
    cursor: pointer;
    font-size: 14px;
    text-align: left;
    transition: all 0.15s;
    color: #374151;
  }
  .example-btn:hover {
    border-color: #0ea5e9;
    background: #f0f9ff;
    color: #0369a1;
  }

  .messages {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .message {
    padding: 16px 20px;
    border-radius: 12px;
  }
  .message.user {
    background: #e0f2fe;
    margin-left: 40px;
  }
  .message.assistant {
    background: white;
    border: 1px solid #e5e7eb;
    margin-right: 20px;
  }
  .message.error .error-body {
    color: #dc2626;
    background: #fef2f2;
    padding: 12px;
    border-radius: 8px;
  }

  .message-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    font-size: 13px;
    font-weight: 500;
    color: #6b7280;
  }
  .avatar {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 700;
    color: white;
  }
  .user-avatar {
    background: #6366f1;
  }
  .ai-avatar {
    background: linear-gradient(135deg, #0ea5e9, #6366f1);
  }

  .message-body {
    font-size: 15px;
    line-height: 1.8;
    word-break: break-word;
  }

  .sources {
    margin-top: 12px;
    padding-top: 10px;
    border-top: 1px solid #f3f4f6;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .sources-label {
    font-size: 12px;
    color: #9ca3af;
    margin-right: 4px;
  }
  .source-tag {
    font-size: 11px;
    padding: 3px 10px;
    background: #f9fafb;
    border: 1px solid;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    color: #4b5563;
  }
  .source-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .loading-dots {
    display: flex;
    gap: 6px;
    padding: 4px 0;
  }
  .loading-dots span {
    width: 8px;
    height: 8px;
    background: #7dd3fc;
    border-radius: 50%;
    animation: bounce 1.2s infinite;
  }
  .loading-dots span:nth-child(2) {
    animation-delay: 0.15s;
  }
  .loading-dots span:nth-child(3) {
    animation-delay: 0.3s;
  }
  @keyframes bounce {
    0%,
    80%,
    100% {
      transform: scale(0.6);
      opacity: 0.4;
    }
    40% {
      transform: scale(1);
      opacity: 1;
    }
  }

  footer {
    padding: 16px 24px 20px;
    background: white;
    border-top: 1px solid #e5e7eb;
  }
  .input-area {
    display: flex;
    gap: 10px;
    align-items: flex-end;
  }
  textarea {
    flex: 1;
    padding: 12px 16px;
    border: 2px solid #e5e7eb;
    border-radius: 12px;
    font-size: 15px;
    font-family: inherit;
    resize: none;
    outline: none;
    transition: border-color 0.15s;
    min-height: 48px;
    max-height: 120px;
  }
  textarea:focus {
    border-color: #0ea5e9;
  }
  .send-btn {
    padding: 12px 24px;
    background: #0ea5e9;
    color: white;
    border: none;
    border-radius: 12px;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s;
    white-space: nowrap;
  }
  .send-btn:hover:not(:disabled) {
    background: #0284c7;
  }
  .send-btn:disabled {
    background: #7dd3fc;
    cursor: not-allowed;
  }
  .disclaimer {
    margin-top: 10px;
    text-align: center;
    font-size: 11px;
    color: #9ca3af;
  }
</style>
