(function () {
  'use strict';

  var Logic = window.PipeLogic;
  var boardElement = document.getElementById('board');
  var difficultyElement = document.getElementById('difficulty');
  var newGameElement = document.getElementById('new-game');
  var movesElement = document.getElementById('moves');
  var timerElement = document.getElementById('timer');
  var statusElement = document.getElementById('status');

  var board = null;
  var cells = [];
  var moves = 0;
  var elapsedSeconds = 0;
  var startedAt = 0;
  var timerId = null;
  var timerRunning = false;
  var solved = false;

  var TYPE_NAMES = {
    straight: '直線パイプ',
    curve: 'カーブパイプ',
    tee: 'T字パイプ',
    cross: '十字パイプ',
    source: '水源',
    goal: 'ゴール'
  };

  var SHAPES = {
    straight: '<path class="pipe" d="M 50 -4 V 104" />',
    curve: '<path class="pipe" d="M 50 -4 A 54 54 0 0 1 104 50" />',
    tee: '<path class="pipe" d="M 50 -4 V 104 M 50 50 H 104" />',
    cross: '<path class="pipe" d="M 50 -4 V 104 M -4 50 H 104" />',
    source: '<path class="pipe" d="M 50 -4 V 50" /><circle class="endpoint-core" cx="50" cy="50" r="16" />',
    goal: '<path class="pipe" d="M 50 -4 V 50" /><rect class="endpoint-core" x="34" y="34" width="32" height="32" rx="6" />'
  };

  function formatTime(totalSeconds) {
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    return minutes + ':' + String(seconds).padStart(2, '0');
  }

  function updateTimer() {
    if (timerRunning) {
      elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
    }
    timerElement.textContent = formatTime(elapsedSeconds);
  }

  function startTimer() {
    if (timerRunning || solved) {
      return;
    }
    startedAt = Date.now();
    timerRunning = true;
    timerId = window.setInterval(updateTimer, 250);
  }

  function stopTimer() {
    if (timerRunning) {
      elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
    }
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    timerRunning = false;
    updateTimer();
  }

  function pipeSvg(tile) {
    var degrees = tile.rotation * 90;
    return '<svg aria-hidden="true" focusable="false" viewBox="0 0 100 100">' +
      '<g transform="rotate(' + degrees + ' 50 50)">' + SHAPES[tile.type] + '</g>' +
      '</svg>';
  }

  function tileLabel(tile, index) {
    var position = Logic.positionOf(board.size, index);
    var place = (position.y + 1) + '行' + (position.x + 1) + '列';
    if (tile.fixed) {
      return place + 'の' + TYPE_NAMES[tile.type];
    }
    return place + 'の' + TYPE_NAMES[tile.type] + '、' + (tile.rotation * 90) + '度';
  }

  function updateCell(cell, tile, index, flow) {
    var classNames = ['tile', 'tile-' + tile.type];
    if (tile.fixed) {
      classNames.push('fixed');
    }
    if (flow.reached.has(index)) {
      classNames.push('wet');
    }
    cell.className = classNames.join(' ');
    cell.innerHTML = pipeSvg(tile);

    var hiddenLabel = document.createElement('span');
    hiddenLabel.className = 'visually-hidden';
    hiddenLabel.textContent = tileLabel(tile, index);
    cell.appendChild(hiddenLabel);
  }

  function updateBoard() {
    var flow = Logic.computeFlow(board);
    for (var index = 0; index < cells.length; index += 1) {
      updateCell(cells[index], board.tiles[index], index, flow);
    }
    return flow;
  }

  function buildBoard() {
    boardElement.className = 'board size-' + board.size;
    boardElement.replaceChildren();
    cells = board.tiles.map(function (tile, index) {
      var cell = document.createElement(tile.fixed ? 'div' : 'button');
      if (!tile.fixed) {
        cell.type = 'button';
      }
      cell.dataset.index = String(index);
      boardElement.appendChild(cell);
      return cell;
    });
    updateBoard();
  }

  function generateUnsolvedBoard(size) {
    var candidate = Logic.generateBoard(size);
    for (var attempt = 0; attempt < 20 && Logic.isSolved(candidate); attempt += 1) {
      candidate = Logic.generateBoard(size);
    }
    return candidate;
  }

  function startGame(size) {
    stopTimer();
    board = generateUnsolvedBoard(size);
    moves = 0;
    elapsedSeconds = 0;
    solved = false;
    movesElement.textContent = '0';
    timerElement.textContent = '0:00';
    statusElement.textContent = '';
    buildBoard();
  }

  function finishGame() {
    solved = true;
    stopTimer();
    statusElement.textContent = 'クリア。手数 ' + moves + '、時間 ' + formatTime(elapsedSeconds) + '。';
  }

  function rotateAt(index) {
    if (solved || !board || board.tiles[index].fixed) {
      return;
    }
    startTimer();
    board = Logic.rotateBoardTile(board, index);
    moves += 1;
    movesElement.textContent = String(moves);
    var flow = updateBoard();
    if (flow.complete) {
      finishGame();
    }
  }

  boardElement.addEventListener('click', function (event) {
    var button = event.target.closest('button.tile');
    if (!button || !boardElement.contains(button)) {
      return;
    }
    rotateAt(Number(button.dataset.index));
  });

  difficultyElement.addEventListener('change', function () {
    startGame(Number(difficultyElement.value));
  });

  newGameElement.addEventListener('click', function () {
    startGame(Number(difficultyElement.value));
  });

  startGame(Number(difficultyElement.value));
})();
