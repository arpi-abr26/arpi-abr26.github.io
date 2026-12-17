// Frogger - JavaScript port of the Java version (FroggerMain.java and friends).
// Needs: <canvas id="frogger" width="600" height="600"> and the res/ folder next to this file.
(() => {
  const BASE = document.currentScript.src.replace(/[^/]*$/, '') + 'res/';
  const canvas = document.getElementById('frogger');
  const ctx = canvas.getContext('2d');
  canvas.style.maxWidth = '100%';
  canvas.style.height = 'auto';
  canvas.style.imageRendering = 'pixelated';

  // ---------- Resources ----------
  const FILES = {
    frogUp: 'FrogUp', frogUpJ: 'FrogUpJumping', frogDown: 'FrogDown', frogDownJ: 'FrogDownJumping',
    frogLeft: 'FrogLeft', frogLeftJ: 'FrogLeftJumping', frogRight: 'FrogRight', frogRightJ: 'FrogRightJumping',
    background: 'background', froggerName: 'FroggerName', pressSpace: 'pressSpaceToBegin', tinyFrog: 'tinyFrog',
    car0: 'Car0', car1: 'Car1', car2: 'Car2', car3: 'Car3', car4: 'Car4', winningFrog: 'winningFrog',
    log1: 'log1', log2: 'log2', log3: 'log3', log4: 'log4', turtle1: 'turtle1', turtle2: 'turtle2', turtle3: 'turtle3',
    empty: 'empty', black: 'black', dead: 'dead', youWin: 'youWin', youLose: 'youLose', restart: 'restart',
    carCrash1: 'carCrash1', carCrash2: 'carCrash2', carCrash3: 'carCrash3',
    splash1: 'splash1', splash2: 'splash2', splash3: 'splash3',
    crocOpenLeft: 'crocOpenLeft', crocClosedLeft: 'crocClosedLeft', crocOpenRight: 'crocOpenRight', crocClosedRight: 'crocClosedRight',
  };
  const R = {};
  const loadAll = () => Promise.all(Object.entries(FILES).map(([k, f]) => new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { R[k] = img; res(); };
    img.onerror = () => rej(new Error('Could not load ' + f + '.png'));
    img.src = BASE + f + '.png';
  })));

  // ---------- Sprites ----------
  class Sprite {
    constructor(img, x, y) { this.img = img; this.x = x; this.y = y; }
    draw() { ctx.drawImage(this.img, this.x, this.y); }
    hits(o) { // rectangle overlap, same as java.awt.Rectangle.intersects
      return this.x < o.x + o.img.width && o.x < this.x + this.img.width &&
             this.y < o.y + o.img.height && o.y < this.y + this.img.height;
    }
  }

  class Frog extends Sprite {
    constructor() {
      super(R.frogUp, 300, 525);
      this.frameCount = 0;
      this.moved = { w: false, a: false, s: false, d: false };
    }
    move(k) {
      this.frameCount = 0;
      this.moved[k] = true;
      if (k === 'w' && this.y > 0)   { this.y -= 30; this.img = R.frogUpJ; }
      if (k === 's' && this.y < 502) { this.y += 30; this.img = R.frogDownJ; }
      if (k === 'd' && this.x < 570) { this.x += 30; this.img = R.frogRightJ; }
      if (k === 'a' && this.x > 0)   { this.x -= 30; this.img = R.frogLeftJ; }
    }
    draw() {
      if (++this.frameCount > 10) {
        const rest = { w: R.frogUp, s: R.frogDown, a: R.frogLeft, d: R.frogRight };
        for (const k in this.moved) if (this.moved[k]) { this.img = rest[k]; this.moved[k] = false; }
      }
      super.draw();
    }
  }

  class Mover extends Sprite { // cars, logs and turtles
    constructor(img, x, y, vx) { super(img, x, y); this.vx = vx; }
    update() {
      this.x += this.vx;
      if (this.x > 700) this.x = -100;
      if (this.x < -100) this.x = 700;
    }
  }

  class Turtle extends Mover {
    constructor(img, x, y, vx) { super(img, x, y, vx); this.frameCount = 0; }
    draw() {
      this.frameCount++;
      super.draw();
      const f = this.frameCount % 33;
      if (f === 0) this.img = R.turtle1;
      if (f === 11) this.img = R.turtle2;
      if (f === 22) this.img = R.turtle3;
    }
  }

  class Death extends Sprite {
    constructor(type, x, y) { super(R.empty, x, y); this.type = type; this.frameCount = 0; }
    draw() {
      const n = ++this.frameCount, t = this.type;
      if (t === 'right') {
        if (n > 1) this.img = R.crocClosedRight;
        if (n > 30) this.img = R.crocOpenRight;
        if (n > 60) this.img = R.crocClosedRight;
      } else {
        const seq = t === 'water' ? [R.splash1, R.splash2, R.splash3] : [R.carCrash1, R.carCrash2, R.carCrash3];
        if (n > 10) this.img = seq[0];
        if (n > 20) this.img = seq[1];
        if (n > 30) this.img = seq[2];
        if (n > 40) this.img = R.dead;
        if (n > 70) this.img = R.empty;
      }
      super.draw();
    }
  }

  // ---------- Game state ----------
  const rx = () => Math.floor(Math.random() * 600) + 1;
  const speed = max => Math.floor(Math.random() * max) + 1;
  let S;

  function build(started) {
    const cars = [], logs = [];
    // [image, y, direction]: 4 cars per lane
    [['car0', 495, -1], ['car1', 465, 1], ['car2', 435, -1], ['car3', 405, 1], ['car4', 375, -1], ['car1', 345, 1]]
      .forEach(([img, y, dir]) => {
        const v = dir * speed(3);
        for (let i = 0; i < 4; i++) cars.push(new Mover(R[img], rx(), y, v));
      });
    // [image, y, direction, count]
    [['log3', 285, -1, 4], ['log1', 255, 1, 8], ['log4', 195, 1, 3], ['log2', 135, 1, 6]]
      .forEach(([img, y, dir, n]) => {
        const v = dir * speed(2);
        for (let i = 0; i < n; i++) logs.push(new Mover(R[img], rx(), y, v));
      });
    [[225, 163], [165, -163]].forEach(([y, off]) => {
      const v = -speed(2);
      for (let i = 0; i < 4; i++) logs.push(new Turtle(R.turtle1, 200 * i + off, y, v));
    });
    S = {
      started, cars, logs, frog: new Frog(), death: null,
      dead: false, dead2: false, won: false, lost: false, deaths: 0,
      pads: [74, 220, 350, 490].map(x => new Sprite(R.winningFrog, x, 88)),
      crossed: [false, false, false, false],
      lives: [10, 60, 110].map(x => new Sprite(R.tinyFrog, x, 560)),
    };
  }

  function update() {
    const { cars, logs, frog } = S;

    // keep logs / cars from overlapping each other
    for (let i = 0; i < logs.length; i++)
      for (let j = 0; j < logs.length; j++)
        if (i !== j && logs[i].hits(logs[j])) { logs[j].x = rx(); logs[j].y = logs[i].y; }
    for (let i = 0; i < cars.length; i++)
      for (let j = 0; j < cars.length; j++)
        if (i !== j && cars[i].hits(cars[j])) { cars[i].x = rx(); }

    // reached the top
    if (frog.y < 135) {
      S.pads.forEach((p, i) => { if (frog.hits(p)) S.crossed[i] = true; });
      frog.x = 300; frog.y = 525;
    }

    // right edge of the screen: crocodile
    if (frog.x > 570) { S.death = new Death('right', 550, frog.y - 20); S.dead = true; }

    // water: you need to be on a log or turtle
    if (frog.y < 315 && frog.x > 29 && frog.x < 571) {
      S.dead = true;
      S.death = new Death('water', frog.x - 10, frog.y - 10);
      for (const l of logs) if (l.hits(frog)) { S.dead = false; frog.x += l.vx; }
    }

    // cars
    for (const c of cars) {
      if (c.hits(frog)) { S.dead = true; S.death = new Death('car', frog.x - 10, frog.y - 10); }
      c.update();
    }

    if (S.dead) {
      S.dead2 = true;
      frog.x = 300; frog.y = 525;
      S.deaths++;
      S.dead = false;
    }

    for (const l of logs) l.update();

    if (S.crossed.every(Boolean)) S.won = true;
    if (S.deaths >= 4) S.lost = true;
  }

  function render() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 600, 600);
    ctx.drawImage(R.background, 0, 0);

    if (S.started) {
      S.cars.forEach(c => c.draw());
      S.logs.forEach(l => l.draw());
      S.pads.forEach((p, i) => { if (S.crossed[i]) p.draw(); });
      S.lives.forEach(l => l.draw());
      if (S.deaths >= 1) ctx.drawImage(R.black, 110, 560);
      if (S.deaths >= 2) ctx.drawImage(R.black, 60, 560);
      if (S.deaths >= 3) ctx.drawImage(R.black, 10, 560);

      if (!S.won && !S.lost) {
        if (!S.dead2) S.frog.draw();
        else {
          S.death.draw();
          if (S.death.frameCount > 70) { S.dead2 = false; S.frog.draw(); }
        }
      }
    }
    if (S.won)  { ctx.drawImage(R.youWin, 186, 284);  ctx.drawImage(R.restart, 211, 350); }
    if (S.lost) { ctx.drawImage(R.youLose, 164, 270); ctx.drawImage(R.restart, 211, 350); }
    if (!S.started) {
      ctx.drawImage(R.froggerName, 50, 290);
      ctx.drawImage(R.pressSpace, 206, 375);
    }
  }

  // ---------- Input ----------
  function press(k) { // k is one of: w a s d space r
    if (k === 'r') { build(false); return; }
    if (k === ' ') { S.started = true; return; }
    if (S.started && !S.dead2) S.frog.move(k);
  }

  const KEYMAP = { w: 'w', a: 'a', s: 's', d: 'd', r: 'r', ' ': ' ',
    arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd' };

  document.addEventListener('keydown', e => {
    const k = KEYMAP[e.key.toLowerCase()];
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(?:input|textarea|select)$/i.test(e.target.tagName)) return;
    e.preventDefault(); // stop space / arrows from scrolling the page
    if (!e.repeat) press(k);
  });

  // On-screen buttons for phones / tablets
  function addTouchControls() {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    const box = document.createElement('div');
    box.style.cssText = 'display:grid;grid-template-columns:repeat(3,64px);gap:8px;margin:12px 0;touch-action:manipulation;user-select:none';
    const btn = (label, key, col, row) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `grid-column:${col};grid-row:${row};height:56px;font-size:22px`;
      b.addEventListener('pointerdown', e => { e.preventDefault(); press(key); });
      box.appendChild(b);
    };
    btn('▲', 'w', 2, 1); btn('◀', 'a', 1, 2); btn('▼', 's', 2, 2); btn('▶', 'd', 3, 2);
    btn('Start', ' ', 1, 3); btn('Restart', 'r', 2, 3);
    box.lastChild.style.gridColumn = '2 / span 2';
    canvas.insertAdjacentElement('afterend', box);
  }

  // ---------- Main loop (fixed 60 updates/second) ----------
  const STEP = 1000 / 60;
  let last = null, acc = 0;
  function frame(t) {
    if (last === null) last = t;
    acc += Math.min(t - last, 100);
    last = t;
    while (acc >= STEP) { update(); render(); acc -= STEP; }
    requestAnimationFrame(frame);
  }

  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 600, 600);
  ctx.fillStyle = '#fff'; ctx.font = '20px sans-serif'; ctx.fillText('Loading Frogger...', 220, 300);
  loadAll().then(() => { build(false); addTouchControls(); requestAnimationFrame(frame); })
    .catch(err => { console.error(err); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 600, 600); ctx.fillStyle = '#f66'; ctx.fillText(err.message, 40, 300); });
})();
