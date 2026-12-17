(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PipeLogic = factory();
  }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  var NORTH = 0;
  var EAST = 1;
  var SOUTH = 2;
  var WEST = 3;
  var DIRECTIONS = [NORTH, EAST, SOUTH, WEST];
  var DX = [0, 1, 0, -1];
  var DY = [-1, 0, 1, 0];

  var BASE_CONNECTIONS = {
    straight: [NORTH, SOUTH],
    curve: [NORTH, EAST],
    tee: [NORTH, EAST, SOUTH],
    cross: [NORTH, EAST, SOUTH, WEST],
    source: [NORTH],
    goal: [NORTH]
  };

  var PIPE_TYPES = ['straight', 'curve', 'tee', 'cross'];

  function normalizeRotation(rotation) {
    return ((rotation % 4) + 4) % 4;
  }

  function connectionsFor(type, rotation) {
    var base = BASE_CONNECTIONS[type];
    if (!base) {
      throw new Error('Unknown tile type: ' + type);
    }
    var amount = normalizeRotation(rotation || 0);
    return base.map(function (direction) {
      return (direction + amount) % 4;
    }).sort(function (a, b) {
      return a - b;
    });
  }

  function hasConnection(tile, direction) {
    return connectionsFor(tile.type, tile.rotation).indexOf(direction) !== -1;
  }

  function rotateTile(tile) {
    if (tile.fixed) {
      return copyTile(tile);
    }
    var rotated = copyTile(tile);
    rotated.rotation = normalizeRotation(rotated.rotation + 1);
    return rotated;
  }

  function copyTile(tile) {
    return {
      type: tile.type,
      rotation: normalizeRotation(tile.rotation || 0),
      fixed: Boolean(tile.fixed)
    };
  }

  function copyBoard(board) {
    return {
      size: board.size,
      source: board.source,
      goal: board.goal,
      solutionPath: board.solutionPath ? board.solutionPath.slice() : [],
      solutionRotations: board.solutionRotations ? board.solutionRotations.slice() : [],
      pathIndexes: board.pathIndexes ? board.pathIndexes.slice() : [],
      tiles: board.tiles.map(copyTile)
    };
  }

  function rotateBoardTile(board, index) {
    if (index < 0 || index >= board.tiles.length) {
      throw new Error('Tile index out of range: ' + index);
    }
    var next = copyBoard(board);
    next.tiles[index] = rotateTile(board.tiles[index]);
    return next;
  }

  function indexOf(size, x, y) {
    return y * size + x;
  }

  function positionOf(size, index) {
    return {
      x: index % size,
      y: Math.floor(index / size)
    };
  }

  function directionBetween(from, to) {
    var dx = to.x - from.x;
    var dy = to.y - from.y;
    for (var direction = 0; direction < 4; direction += 1) {
      if (DX[direction] === dx && DY[direction] === dy) {
        return direction;
      }
    }
    throw new Error('Positions are not adjacent');
  }

  function rotationForConnections(type, requiredDirections) {
    for (var rotation = 0; rotation < 4; rotation += 1) {
      var connections = connectionsFor(type, rotation);
      var matches = requiredDirections.every(function (direction) {
        return connections.indexOf(direction) !== -1;
      });
      if (matches && connections.length === requiredDirections.length) {
        return rotation;
      }
    }
    throw new Error('No rotation for ' + type + ' matches directions ' + requiredDirections.join(','));
  }

  function randomInt(limit, rng) {
    return Math.floor(rng() * limit);
  }

  function generateSolutionPath(size, rng) {
    var startY = randomInt(size, rng);
    var endY = randomInt(size, rng);
    var x = 0;
    var y = startY;
    var path = [{ x: x, y: y }];

    while (x < size - 1) {
      var targetY = randomInt(size, rng);
      while (y !== targetY) {
        y += targetY > y ? 1 : -1;
        path.push({ x: x, y: y });
      }
      x += 1;
      path.push({ x: x, y: y });
    }

    while (y !== endY) {
      y += endY > y ? 1 : -1;
      path.push({ x: x, y: y });
    }

    return path;
  }

  function tileForPathCell(cell, previous, next) {
    if (!previous) {
      return {
        type: 'source',
        rotation: directionBetween(cell, next),
        fixed: true
      };
    }
    if (!next) {
      return {
        type: 'goal',
        rotation: directionBetween(cell, previous),
        fixed: true
      };
    }

    var directions = [directionBetween(cell, previous), directionBetween(cell, next)];
    var type = Math.abs(directions[0] - directions[1]) === 2 ? 'straight' : 'curve';
    return {
      type: type,
      rotation: rotationForConnections(type, directions),
      fixed: false
    };
  }

  function validateSize(size) {
    if (!Number.isInteger(size) || size < 3 || size > 12) {
      throw new Error('Board size must be an integer from 3 to 12');
    }
  }

  function sameConnections(type, firstRotation, secondRotation) {
    var first = connectionsFor(type, firstRotation).join(',');
    var second = connectionsFor(type, secondRotation).join(',');
    return first === second;
  }

  function generateBoard(size, rng) {
    validateSize(size);
    var random = rng || Math.random;
    var path = generateSolutionPath(size, random);
    var tiles = new Array(size * size);
    var solutionRotations = new Array(size * size).fill(null);
    var solutionPath = new Array(size * size).fill(false);
    var pathIndexes = [];

    for (var pathIndex = 0; pathIndex < path.length; pathIndex += 1) {
      var cell = path[pathIndex];
      var boardIndex = indexOf(size, cell.x, cell.y);
      var tile = tileForPathCell(cell, path[pathIndex - 1], path[pathIndex + 1]);
      tiles[boardIndex] = tile;
      solutionRotations[boardIndex] = tile.rotation;
      solutionPath[boardIndex] = true;
      pathIndexes.push(boardIndex);
    }

    for (var index = 0; index < tiles.length; index += 1) {
      if (!tiles[index]) {
        tiles[index] = {
          type: PIPE_TYPES[randomInt(PIPE_TYPES.length, random)],
          rotation: randomInt(4, random),
          fixed: false
        };
      }
      if (!tiles[index].fixed) {
        tiles[index].rotation = randomInt(4, random);
      }
    }

    var editablePathIndexes = pathIndexes.filter(function (pathBoardIndex) {
      return !tiles[pathBoardIndex].fixed;
    });
    var solutionAlreadyAligned = editablePathIndexes.every(function (pathBoardIndex) {
      return sameConnections(
        tiles[pathBoardIndex].type,
        tiles[pathBoardIndex].rotation,
        solutionRotations[pathBoardIndex]
      );
    });
    if (solutionAlreadyAligned && editablePathIndexes.length > 0) {
      var firstPathIndex = editablePathIndexes[0];
      tiles[firstPathIndex].rotation = normalizeRotation(tiles[firstPathIndex].rotation + 1);
    }

    return {
      size: size,
      source: pathIndexes[0],
      goal: pathIndexes[pathIndexes.length - 1],
      solutionPath: solutionPath,
      solutionRotations: solutionRotations,
      pathIndexes: pathIndexes,
      tiles: tiles.map(copyTile)
    };
  }

  function restoreSolution(board) {
    var restored = copyBoard(board);
    for (var index = 0; index < restored.tiles.length; index += 1) {
      if (board.solutionRotations && board.solutionRotations[index] !== null && board.solutionRotations[index] !== undefined) {
        restored.tiles[index].rotation = normalizeRotation(board.solutionRotations[index]);
      }
    }
    return restored;
  }

  function computeFlow(board) {
    validateSize(board.size);
    if (!board.tiles || board.tiles.length !== board.size * board.size) {
      throw new Error('Board tile count does not match board size');
    }

    var source = typeof board.source === 'number' ? board.source : board.tiles.findIndex(function (tile) {
      return tile.type === 'source';
    });
    var goal = typeof board.goal === 'number' ? board.goal : board.tiles.findIndex(function (tile) {
      return tile.type === 'goal';
    });
    var reached = new Set();
    if (source < 0) {
      return { reached: reached, complete: false };
    }

    var queue = [source];
    reached.add(source);

    while (queue.length > 0) {
      var currentIndex = queue.shift();
      var currentPosition = positionOf(board.size, currentIndex);
      var currentTile = board.tiles[currentIndex];
      var connections = connectionsFor(currentTile.type, currentTile.rotation);

      for (var connectionIndex = 0; connectionIndex < connections.length; connectionIndex += 1) {
        var direction = connections[connectionIndex];
        var x = currentPosition.x + DX[direction];
        var y = currentPosition.y + DY[direction];
        if (x < 0 || x >= board.size || y < 0 || y >= board.size) {
          continue;
        }

        var neighborIndex = indexOf(board.size, x, y);
        if (reached.has(neighborIndex)) {
          continue;
        }

        var neighbor = board.tiles[neighborIndex];
        var opposite = (direction + 2) % 4;
        if (hasConnection(neighbor, opposite)) {
          reached.add(neighborIndex);
          queue.push(neighborIndex);
        }
      }
    }

    return {
      reached: reached,
      complete: goal >= 0 && reached.has(goal)
    };
  }

  function isSolved(board) {
    return computeFlow(board).complete;
  }

  return {
    NORTH: NORTH,
    EAST: EAST,
    SOUTH: SOUTH,
    WEST: WEST,
    DIRECTIONS: DIRECTIONS,
    connectionsFor: connectionsFor,
    rotateTile: rotateTile,
    rotateBoardTile: rotateBoardTile,
    generateBoard: generateBoard,
    restoreSolution: restoreSolution,
    computeFlow: computeFlow,
    isSolved: isSolved,
    indexOf: indexOf,
    positionOf: positionOf
  };
});
