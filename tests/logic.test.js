'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const logic = require('../logic.js');

function rngFactory(seed) {
  let state = seed >>> 0;
  return function rng() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function emptyTiles(size, fillType = 'cross') {
  return Array.from({ length: size * size }, () => ({
    type: fillType,
    rotation: 0,
    fixed: false
  }));
}

test('connectionsFor rotates each pipe shape clockwise', () => {
  assert.deepEqual(logic.connectionsFor('straight', 0), [logic.NORTH, logic.SOUTH]);
  assert.deepEqual(logic.connectionsFor('straight', 1), [logic.EAST, logic.WEST]);
  assert.deepEqual(logic.connectionsFor('curve', 0), [logic.NORTH, logic.EAST]);
  assert.deepEqual(logic.connectionsFor('curve', 1), [logic.EAST, logic.SOUTH]);
  assert.deepEqual(logic.connectionsFor('tee', 2), [logic.SOUTH, logic.WEST, logic.NORTH].sort((a, b) => a - b));
  assert.deepEqual(logic.connectionsFor('cross', 3), [logic.NORTH, logic.EAST, logic.SOUTH, logic.WEST]);
});

test('rotateTile rotates ordinary tiles and keeps fixed tiles unchanged', () => {
  const ordinary = { type: 'curve', rotation: 3, fixed: false };
  assert.deepEqual(logic.rotateTile(ordinary), { type: 'curve', rotation: 0, fixed: false });

  const fixed = { type: 'source', rotation: 1, fixed: true };
  assert.deepEqual(logic.rotateTile(fixed), fixed);
});

test('rotateBoardTile is pure and updates only the requested tile', () => {
  const tiles = emptyTiles(3);
  tiles[4] = { type: 'curve', rotation: 0, fixed: false };
  const board = { size: 3, source: 0, goal: 8, tiles };

  const rotated = logic.rotateBoardTile(board, 4);
  assert.equal(board.tiles[4].rotation, 0);
  assert.equal(rotated.tiles[4].rotation, 1);
  assert.notEqual(rotated, board);
  assert.notEqual(rotated.tiles, board.tiles);
});

test('computeFlow follows matching connections from source to goal', () => {
  const tiles = emptyTiles(3);
  tiles[0] = { type: 'source', rotation: logic.EAST, fixed: true };
  tiles[1] = { type: 'straight', rotation: 1, fixed: false };
  tiles[2] = { type: 'goal', rotation: logic.WEST, fixed: true };
  const board = { size: 3, source: 0, goal: 2, tiles };

  const flow = logic.computeFlow(board);
  assert.equal(flow.complete, true);
  assert.equal(flow.reached.has(0), true);
  assert.equal(flow.reached.has(1), true);
  assert.equal(flow.reached.has(2), true);
});

test('computeFlow stops at a mismatched pipe opening', () => {
  const tiles = emptyTiles(3);
  tiles[0] = { type: 'source', rotation: logic.EAST, fixed: true };
  tiles[1] = { type: 'straight', rotation: 0, fixed: false };
  tiles[2] = { type: 'goal', rotation: logic.WEST, fixed: true };
  const board = { size: 3, source: 0, goal: 2, tiles };

  const flow = logic.computeFlow(board);
  assert.equal(flow.complete, false);
  assert.deepEqual([...flow.reached].sort(), [0]);
});

test('computeFlow follows curved pipes through intermediate tiles', () => {
  const tiles = emptyTiles(3, 'straight');
  tiles[0] = { type: 'source', rotation: logic.EAST, fixed: true };
  tiles[1] = { type: 'curve', rotation: 2, fixed: false }; // west + south
  tiles[4] = { type: 'straight', rotation: 0, fixed: false }; // north + south
  tiles[7] = { type: 'goal', rotation: logic.NORTH, fixed: true };
  const board = { size: 3, source: 0, goal: 7, tiles };

  const flow = logic.computeFlow(board);
  assert.equal(flow.complete, true);
  assert.equal(flow.reached.has(1), true);
  assert.equal(flow.reached.has(4), true);
  assert.equal(flow.reached.has(7), true);
});

test('generated boards do not begin with the solution path already aligned', () => {
  for (const size of [5, 6, 8]) {
    const board = logic.generateBoard(size, rngFactory(1000 + size));
    const editablePathIndexes = board.pathIndexes.filter((index) => !board.tiles[index].fixed);
    const alignedCount = editablePathIndexes.filter((index) => {
      const actual = logic.connectionsFor(board.tiles[index].type, board.tiles[index].rotation).join(',');
      const solved = logic.connectionsFor(board.tiles[index].type, board.solutionRotations[index]).join(',');
      return actual === solved;
    }).length;
    assert.notEqual(alignedCount, editablePathIndexes.length);
  }
});

test('generated boards are solvable for every supported size', () => {
  for (const size of [5, 6, 8]) {
    for (let seed = 1; seed <= 20; seed += 1) {
      const board = logic.generateBoard(size, rngFactory(seed * 97 + size));
      const solved = logic.restoreSolution(board);
      assert.equal(logic.isSolved(solved), true, `size ${size}, seed ${seed}`);

      const sources = board.tiles.filter((tile) => tile.type === 'source');
      const goals = board.tiles.filter((tile) => tile.type === 'goal');
      assert.equal(sources.length, 1);
      assert.equal(goals.length, 1);
      assert.equal(sources[0].fixed, true);
      assert.equal(goals[0].fixed, true);
      assert.equal(board.tiles.length, size * size);
    }
  }
});

test('generated boards include the required pipe shapes in the tile inventory', () => {
  const board = logic.generateBoard(8, rngFactory(42));
  const types = new Set(board.tiles.map((tile) => tile.type));
  assert.equal(types.has('straight'), true);
  assert.equal(types.has('curve'), true);
});

test('generateBoard rejects invalid sizes', () => {
  assert.throws(() => logic.generateBoard(2), /Board size/);
  assert.throws(() => logic.generateBoard(13), /Board size/);
  assert.throws(() => logic.generateBoard(6.5), /Board size/);
});
