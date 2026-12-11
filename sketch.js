// p5.js 圓圈畫布與逐一點數互動。
var circles = [];
var countedCircles = 0;
var circleCanvas;

function setup() {
  var container = document.getElementById('canvas-container');
  circleCanvas = createCanvas(Math.max(container.clientWidth, 280), 390);
  circleCanvas.parent(container);
  circleCanvas.elt.setAttribute('aria-label', '點選圓圈來數數');
  circleCanvas.elt.setAttribute('role', 'img');
  createCircleRound();
}

function draw() {
  background('#fffaf0');

  circles.forEach(function (circle) {
    stroke('#ffffff');
    strokeWeight(4);
    fill(circle.color);
    circleShape(circle.x, circle.y, circle.radius * 2);

    if (circle.number !== null) {
      noStroke();
      fill('#263238');
      textAlign(CENTER, CENTER);
      textStyle(BOLD);
      textSize(Math.max(20, circle.radius * 0.9));
      text(circle.number, circle.x, circle.y);
    }
  });
}

function circleShape(x, y, diameter) {
  ellipse(x, y, diameter, diameter);
}

function createCircleRound() {
  var count = Math.floor(random(4, 10));
  countedCircles = 0;
  circles = [];
  placeCircles(count);
  updateCountDisplay();
  var message = document.getElementById('game-message');
  if (message) {
    message.textContent = '按圓圈就可以開始數數喔！';
  }
  return count;
}

function placeCircles(count) {
  var colors = ['#ff8a80', '#ffd166', '#8bd3dd', '#b8e986', '#c4a1ff', '#ffb4a2'];
  var width = widthOfCanvas();
  var height = heightOfCanvas();
  var radius = Math.max(22, Math.min(42, width / 10));
  var minDistance = radius * 2 + 12;

  for (var i = 0; i < count; i += 1) {
    var placed = false;
    for (var attempt = 0; attempt < 1200 && !placed; attempt += 1) {
      var candidate = {
        x: random(radius + 8, Math.max(radius + 9, width - radius - 8)),
        y: random(radius + 8, Math.max(radius + 9, height - radius - 8)),
        radius: radius,
        number: null,
        color: colors[i % colors.length]
      };
      placed = circles.every(function (other) {
        return dist(candidate.x, candidate.y, other.x, other.y) >= minDistance;
      });
      if (placed) {
        circles.push(candidate);
      }
    }
  }

  if (circles.length !== count) {
    circles = [];
    var columns = Math.min(3, count);
    var rows = Math.ceil(count / columns);
    radius = Math.max(18, Math.min(32, width / (columns * 2.4), height / (rows * 2.4)));
    for (var j = 0; j < count; j += 1) {
      var column = j % columns;
      var row = Math.floor(j / columns);
      circles.push({
        x: width * (column + 1) / (columns + 1),
        y: height * (row + 1) / (rows + 1),
        radius: radius,
        number: null,
        color: colors[j % colors.length]
      });
    }
  }
}

function mousePressed() {
  for (var i = 0; i < circles.length; i += 1) {
    var circle = circles[i];
    if (circle.number === null && dist(mouseX, mouseY, circle.x, circle.y) <= circle.radius) {
      countedCircles += 1;
      circle.number = countedCircles;
      updateCountDisplay();
      if (countedCircles === circles.length) {
        document.getElementById('game-message').textContent = '數完了！到左邊看看題目吧。';
      }
      return false;
    }
  }
}

function updateCountDisplay() {
  var display = document.getElementById('count-display');
  if (display) {
    display.textContent = '你數到 ' + countedCircles + ' 個圓圈';
  }
}

function widthOfCanvas() {
  return circleCanvas ? circleCanvas.elt.width / pixelDensity() : 320;
}

function heightOfCanvas() {
  return circleCanvas ? circleCanvas.elt.height / pixelDensity() : 390;
}

function windowResized() {
  var container = document.getElementById('canvas-container');
  if (!container || !circleCanvas) {
    return;
  }
  resizeCanvas(Math.max(container.clientWidth, 280), 390);
  placeCircles(circles.length);
}
