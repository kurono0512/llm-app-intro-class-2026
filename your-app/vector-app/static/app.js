// 画面の部品を、HTMLのidで取り出しておく。
const form = document.getElementById('question-form');
const questionInput = document.getElementById('question');
const button = document.getElementById('send-button');
const statusText = document.getElementById('status');
const answerArea = document.getElementById('answer');
const sourcesList = document.getElementById('sources');

// LLMに渡した資料を一覧で表示する。
function showSources(sources) {
  sourcesList.replaceChildren(); // 前回の表示を消す
  for (const source of sources) {
    const item = document.createElement('li');

    const title = document.createElement('strong');
    title.textContent = '[資料' + source.id + '] ' + source.title + ' / ' + source.heading;

    const body = document.createElement('p');
    body.textContent = source.body;

    const note = document.createElement('small');
    // 類似度は1に近いほど、質問と意味が近い。小数第3位まで表示する。
    note.textContent = '原本: data/' + source.source + ' の' + source.slide + '枚目 / 類似度: ' + source.score.toFixed(3);

    item.appendChild(title);
    item.appendChild(body);
    item.appendChild(note);
    sourcesList.appendChild(item);
  }
}

// 「質問する」ボタンを押したときの処理。
async function askQuestion(event) {
  event.preventDefault(); // フォーム送信でページが再読み込みされるのを止める

  const question = questionInput.value.trim();
  if (question === '') {
    statusText.textContent = '質問を入力してください。';
    return;
  }

  // 前回の結果を消し、ボタンを押せないようにする。
  button.disabled = true;
  statusText.textContent = '調べています…';
  answerArea.textContent = '';
  showSources([]);

  try {
    // サーバーに質問を送る。
    const response = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: question })
    });
    const data = await response.json();

    if (!response.ok) {
      // サーバーが返したエラーの説明を表示する。
      let message = '入力内容を確認してください。';
      if (typeof data.detail === 'string') {
        message = data.detail;
      }
      throw new Error(message);
    }

    // textContentを使い、LLMの出力をHTMLとして実行しない。
    answerArea.textContent = data.answer;
    showSources(data.sources);
    statusText.textContent = '完了（入力' + data.input_tokens + 'トークン・出力' + data.output_tokens + 'トークン）';
  } catch (error) {
    statusText.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

form.addEventListener('submit', askQuestion);


// 資料一覧画面の部品を取得
const documentsTab = document.getElementById('documents-tab');
const backButton = document.getElementById('back-button');
const questionView = document.getElementById('question-view');
const documentsView = document.getElementById('documents-view');

// 資料一覧ボタンを押したとき
documentsTab.addEventListener('click', async () => {
  questionView.hidden = true;
  documentsView.hidden = false;

  await loadDocuments();
});

// 戻るボタンを押したとき
backButton.addEventListener('click', () => {
  documentsView.hidden = true;
  questionView.hidden = false;
});

// 資料一覧を取得する
async function loadDocuments() {
  const count = document.getElementById('document-count');
  const list = document.getElementById('document-list');

  count.textContent = '資料を読み込んでいます。';
  list.replaceChildren();

  try {
    const response = await fetch('/api/documents');

    if (!response.ok) {
      throw new Error('資料の取得に失敗しました。');
    }

    const data = await response.json();

    count.textContent = `登録されている資料：${data.count}件`;

    data.documents.forEach(doc => {
      const item = document.createElement('li');

      // 資料情報とボタンを横並びにする
      const row = document.createElement('div');
      row.className = 'document-row';

      // 左側の資料情報
      const info = document.createElement('div');

      const title = document.createElement('strong');
      title.textContent = doc.heading || doc.title || '無題';

      const detail = document.createElement('p');
      detail.textContent =
        `ファイル名：${doc.source} / ページ：${doc.slide}`;

      info.appendChild(title);
      info.appendChild(detail);

      // 右側のボタン
      const toggleButton = document.createElement('button');
      toggleButton.type = 'button';
      toggleButton.textContent = '内容を見る';
      toggleButton.className = 'content-toggle';

      // 資料本文
      const content = document.createElement('div');
      content.className = 'document-content';
      content.textContent = doc.body;
      content.hidden = true;

      // ボタンを押すと本文を開閉
      toggleButton.addEventListener('click', () => {
        content.hidden = !content.hidden;

        toggleButton.textContent = content.hidden
          ? '内容を見る'
          : '閉じる';
      });

      row.appendChild(info);
      row.appendChild(toggleButton);

      item.appendChild(row);
      item.appendChild(content);

      list.appendChild(item);
    });

    if (data.documents.length === 0) {
      count.textContent = '登録されている資料はありません。';
    }

  } catch (error) {
    count.textContent = error.message;
  }
}


// カテゴリごとの質問例
const categoryQuestions = {
  '洗濯': [
    '洗濯機の使い方を教えて',
    '洗濯物を早く乾かすには？',
    '洗剤にはどんな種類がある？'
  ],
  '掃除': [
    '部屋や浴室を清潔に保つ方法は？',
    '洗剤を使うときの注意点は？'
  ],
  '料理・食品管理': [
    '食材の正しい保存方法は？',
    '消費期限と賞味期限の違いは？',
    '食中毒を防ぐには？'
  ],
  '家電': [
    '電子レンジで使えない容器は？',
    '冷蔵庫の使い方を教えて',
    'エアコンの使い方を教えて'
  ],
  '日常生活のトラブル': [
    'ブレーカーが落ちたときは？',
    '家電が動かないときは？',
    '困ったときはどこに相談すればいい？'
  ]
};

// カテゴリ選択時の処理
const categorySelect = document.getElementById('category-select');
const questionExamples = document.getElementById('question-examples');

categorySelect.addEventListener('change', () => {
  questionExamples.replaceChildren();

  const category = categorySelect.value;

  if (!category) {
    return;
  }

  const heading = document.createElement('p');
  heading.textContent = '質問例を選んでください。';
  questionExamples.appendChild(heading);

  categoryQuestions[category].forEach(question => {
    const exampleButton = document.createElement('button');

    exampleButton.type = 'button';
    exampleButton.className = 'example-button';
    exampleButton.textContent = question;

    exampleButton.addEventListener('click', () => {
      questionInput.value = question;
      questionInput.focus();
    });

    questionExamples.appendChild(exampleButton);
  });
});
