// p5.js 與 H5P 的互通、答題統計和 CSV 匯出。
(function () {
  'use strict';

  var STORAGE_KEY = 'kindergarten-counting-records';
  var iframe;
  var currentRound;
  var roundStartedAt;
  var roundAnswered = false;
  var advanceTimer;
  var records = loadRecords();

  renderRecords();
  document.getElementById('export-records').addEventListener('click', exportRecords);
  document.getElementById('clear-records').addEventListener('click', clearRecords);

  window.h5pReady.then(function (readyIframe) {
    if (!readyIframe) {
      return;
    }
    iframe = readyIframe;
    iframe.addEventListener('load', connectH5P);
    connectH5P();
  }).catch(function (error) {
    showGameMessage('題目載入時發生問題，請重新整理後再試一次。');
    console.error('H5P 初始化失敗：', error);
  });

  function connectH5P() {
    if (!iframe || !iframe.contentWindow || !iframe.contentWindow.H5P) {
      return;
    }
    var h5p = iframe.contentWindow.H5P;
    if (h5p.externalDispatcher && !iframe.dataset.countingConnected) {
      h5p.externalDispatcher.on('xAPI', handleXapiEvent);
      iframe.dataset.countingConnected = 'true';
      startNewRound();
    }
  }

  function startNewRound() {
    window.clearTimeout(advanceTimer);
    if (typeof window.createCircleRound !== 'function') {
      window.setTimeout(startNewRound, 100);
      return;
    }

    var circleCount = window.createCircleRound();
    var statementIsTrue = Math.random() < 0.5;
    var statementCount = circleCount;
    if (!statementIsTrue) {
      do {
        statementCount = Math.floor(Math.random() * 6) + 4;
      } while (statementCount === circleCount);
    }

    currentRound = {
      circleCount: circleCount,
      statementCount: statementCount,
      statementIsTrue: statementIsTrue
    };
    roundStartedAt = Date.now();
    roundAnswered = false;
    updateH5PQuestion();
    showGameMessage('按圓圈數一數，再選左邊的答案。');
  }

  function updateH5PQuestion() {
    var frameWindow = iframe.contentWindow;
    var h5p = frameWindow.H5P;
    var instance = h5p.instances && h5p.instances[0];
    if (instance && typeof instance.resetTask === 'function') {
      instance.resetTask();
    }

    var frameDocument = iframe.contentDocument;
    var question = frameDocument.querySelector('.h5p-question-introduction');
    if (!question) {
      question = frameDocument.querySelector('[id^="h5p-tfq"]');
    }
    if (question) {
      question.textContent = '畫面上有 ' + currentRound.statementCount + ' 個圓圈。';
    } else {
      window.setTimeout(updateH5PQuestion, 100);
      return;
    }

    var answers = frameDocument.querySelectorAll('.h5p-true-false-answer');
    if (answers.length >= 2) {
      setAnswerLabel(answers[0], currentRound.statementIsTrue ? '是' : '否');
      setAnswerLabel(answers[1], currentRound.statementIsTrue ? '否' : '是');
    }
  }

  function setAnswerLabel(answer, label) {
    if (answer.firstChild && answer.firstChild.nodeType === Node.TEXT_NODE) {
      answer.firstChild.nodeValue = label;
    } else {
      answer.insertBefore(document.createTextNode(label), answer.firstChild);
    }
    answer.setAttribute('aria-label', label);
  }

  function handleXapiEvent(event) {
    var statement = event && event.data && event.data.statement;
    if (!statement || !statement.verb || !statement.verb.id ||
        statement.verb.id.slice(-8) !== 'answered' || roundAnswered || !currentRound) {
      return;
    }

    roundAnswered = true;
    var isCorrect = Boolean(statement.result && statement.result.success);
    var elapsedSeconds = Math.max(0, (Date.now() - roundStartedAt) / 1000);
    var correctAnswer = currentRound.statementIsTrue ? '是' : '否';
    var record = {
      date: new Date().toISOString(),
      circleCount: currentRound.circleCount,
      statementCount: currentRound.statementCount,
      correct: isCorrect,
      correctAnswer: correctAnswer,
      seconds: elapsedSeconds
    };
    records.push(record);
    var saved = saveRecords();
    renderRecords();
    if (saved) {
      showGameMessage(
        (isCorrect ? '答對了！' : '再加油！') + ' 正確答案是「' + correctAnswer + '」。兩秒後換下一題。'
      );
    } else {
      showGameMessage('答題已完成，但記錄無法存進瀏覽器。兩秒後換下一題。');
    }
    advanceTimer = window.setTimeout(startNewRound, 2000);
  }

  function loadRecords() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      var parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error('讀取答題記錄失敗：', error);
      showGameMessage('無法讀取先前的答題記錄；本次仍可繼續遊戲。');
      return [];
    }
  }

  function saveRecords() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      return true;
    } catch (error) {
      console.error('儲存答題記錄失敗：', error);
      return false;
    }
  }

  function renderRecords() {
    var list = document.getElementById('records-list');
    var correctCount = records.filter(function (record) {
      return record.correct;
    }).length;
    document.getElementById('score-summary').textContent =
      '答對 ' + correctCount + ' 題，共 ' + records.length + ' 題';
    list.textContent = '';

    if (records.length === 0) {
      var emptyRow = document.createElement('tr');
      var emptyCell = document.createElement('td');
      emptyCell.colSpan = 4;
      emptyCell.className = 'empty-records';
      emptyCell.textContent = '還沒有答題記錄';
      emptyRow.appendChild(emptyCell);
      list.appendChild(emptyRow);
      return;
    }

    records.slice().reverse().forEach(function (record) {
      var row = document.createElement('tr');
      appendCell(row, new Date(record.date).toLocaleString());
      appendCell(row, '有 ' + record.circleCount + ' 個圓，題目說有 ' + record.statementCount + ' 個');
      appendCell(row, record.correct ? '答對' : '答錯');
      appendCell(row, Number(record.seconds).toFixed(1) + ' 秒');
      list.appendChild(row);
    });
  }

  function appendCell(row, text) {
    var cell = document.createElement('td');
    cell.textContent = text;
    row.appendChild(cell);
  }

  function exportRecords() {
    if (records.length === 0) {
      showGameMessage('還沒有答題記錄可以匯出喔。');
      return;
    }
    var rows = [
      ['時間', '圓圈數', '題目所說的圓圈數', '結果', '正確答案', '答題秒數']
    ];
    records.forEach(function (record) {
      rows.push([
        new Date(record.date).toLocaleString(),
        record.circleCount,
        record.statementCount,
        record.correct ? '答對' : '答錯',
        record.correctAnswer,
        Number(record.seconds).toFixed(1)
      ]);
    });
    var csv = '\uFEFF' + rows.map(function (row) {
      return row.map(csvCell).join(',');
    }).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = '幼稚園數數樂園-答題記錄.csv';
    link.click();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function csvCell(value) {
    return '"' + String(value).replace(/"/g, '""') + '"';
  }

  function clearRecords() {
    if (records.length === 0) {
      showGameMessage('目前沒有答題記錄需要清空。');
      return;
    }
    if (!window.confirm('確定要清空所有答題記錄嗎？')) {
      return;
    }
    records = [];
    var saved = saveRecords();
    renderRecords();
    showGameMessage(saved ? '答題記錄已清空。' : '畫面上的記錄已清空，但瀏覽器無法儲存變更。');
  }

  function showGameMessage(message) {
    var element = document.getElementById('game-message');
    if (element) {
      element.textContent = message;
    }
  }
})();
