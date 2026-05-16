import { STATS, EVOLUTION, SPRITE_EXT } from './constants.js';

export class UI {
  constructor() {
    this.screen       = document.getElementById('game-screen');
    this.startScreen  = document.getElementById('start-screen');
    this.deadScreen   = document.getElementById('dead-screen');
    this.victoryScreen= document.getElementById('victory-screen');
    this.petSprite    = document.getElementById('pet-sprite');
    this.petNameEl    = document.getElementById('pet-name-display');
    this.stageEl      = document.getElementById('pet-stage');
    this.levelEl      = document.getElementById('pet-level');
    this.ageEl        = document.getElementById('pet-age');
    this.msgEl        = document.getElementById('status-message');
    this.coinEl       = document.getElementById('coin-display');
    this.msgTimer     = null;

    this.bars = {
      hunger:     document.getElementById('bar-hunger'),
      fun:        document.getElementById('bar-fun'),
      health:     document.getElementById('bar-health'),
      hygiene:    document.getElementById('bar-hygiene'),
      discipline: document.getElementById('bar-discipline'),
      energy:     document.getElementById('bar-energy'),
      friendship: document.getElementById('bar-friendship'),
    };

    this._lastPoopCount = -1;
  }

  showStart() {
    this.startScreen.classList.remove('hidden');
    this.screen.classList.add('hidden');
    this.deadScreen.classList.add('hidden');
    this.victoryScreen.classList.add('hidden');
  }

  showGame() {
    this.startScreen.classList.add('hidden');
    this.screen.classList.remove('hidden');
    this.deadScreen.classList.add('hidden');
    this.victoryScreen.classList.add('hidden');
  }

  showDead(name) {
    this.deadScreen.classList.remove('hidden');
    document.getElementById('dead-name').textContent = name;
  }

  showVictory(name) {
    this.victoryScreen.classList.remove('hidden');
    document.getElementById('victory-name').textContent = name;
  }

  update(pet) {
    const ext      = SPRITE_EXT[pet.currentSprite] || 'webp';
    const filename = `${pet.currentSprite}.${ext}`;
    if (!this.petSprite.src.includes(filename)) {
      this.petSprite.src = `images/${filename}`;
    }

    this.petNameEl.textContent = pet.name;
    const stageInfo = EVOLUTION[pet.stage];
    this.stageEl.textContent = stageInfo ? stageInfo.label : '';
    this.levelEl.textContent = `Nv.${pet.friendshipLevel}`;
    this.ageEl.textContent   = `Edad: ${pet.age} ticks`;

    if (this.coinEl) {
      this.coinEl.textContent = `🪙 ${pet.coins}`;
    }

    for (const key of Object.keys(this.bars)) {
      const bar = this.bars[key];
      if (!bar) continue;
      const val = Math.round(pet[key]);
      bar.style.width = `${val}%`;
      if (val <= 30)      bar.style.setProperty('--bar-color', '#ef4444');
      else if (val <= 60) bar.style.setProperty('--bar-color', '#f59e0b');
      else                bar.style.removeProperty('--bar-color');
    }

    this._renderPoop(pet);
    this._updateBackground(pet);
    this._updateShopButtons(pet);

    const disciplineAlert = document.getElementById('discipline-alert');
    if (disciplineAlert) disciplineAlert.classList.toggle('visible', pet.needsDiscipline);

    const sleepAlert = document.getElementById('sleep-alert');
    if (sleepAlert) sleepAlert.classList.toggle('visible', pet.needsSleep && !pet.sleeping);

    this.screen.classList.toggle('sleeping-mode', pet.sleeping);

    if (!pet.alive) this.showDead(pet.name);
    if (pet.won)    this.showVictory(pet.name);
  }

  _updateBackground(pet) {
    const roomBg = document.querySelector('.room-bg');
    if (!roomBg) return;

    let bgSrc = 'images/fondo.webp';
    if (pet.activeBackground === 'space') bgSrc = 'images/space_background.webp';
    else if (pet.activeBackground === 'beach') bgSrc = 'images/beach_background.webp';

    if (!roomBg.src.includes(bgSrc.replace('images/', ''))) {
      roomBg.src = bgSrc;
    }
  }

  _updateShopButtons(pet) {
    const btnBeach  = document.getElementById('btn-buy-beach');
    const btnSpace  = document.getElementById('btn-buy-space');
    const btnPuppy  = document.getElementById('btn-buy-puppy');

    if (btnBeach) {
      if (pet.hasBeachBg) {
        btnBeach.textContent = pet.activeBackground === 'beach' ? '✅ Equipado' : '🏖️ Equipar Playa';
        btnBeach.classList.toggle('shop-equipped', pet.activeBackground === 'beach');
      } else {
        btnBeach.textContent = '🏖️ Playa (100🪙)';
        btnBeach.classList.remove('shop-equipped');
      }
    }

    if (btnSpace) {
      if (pet.hasSpaceBg) {
        btnSpace.textContent = pet.activeBackground === 'space' ? '✅ Equipado' : '🚀 Equipar Espacio';
        btnSpace.classList.toggle('shop-equipped', pet.activeBackground === 'space');
      } else {
        btnSpace.textContent = '🚀 Espacio (200🪙)';
        btnSpace.classList.remove('shop-equipped');
      }
    }

    if (btnPuppy) {
      if (pet.isPuppy) {
        btnPuppy.textContent = '🐶 ¡Ya es Perrito!';
        btnPuppy.disabled = true;
      } else {
        btnPuppy.textContent = '🐶 Perrito (500🪙)';
        btnPuppy.disabled = false;
      }
    }
  }

  _renderPoop(pet) {
    const count = pet.poopPositions.length;
    if (count === this._lastPoopCount) return;

    const room = document.getElementById('room-container');
    room.querySelectorAll('.room-poop').forEach(el => el.remove());
    pet.poopPositions.forEach(pos => {
      const img     = document.createElement('img');
      img.src       = 'images/popo.webp';
      img.className = 'room-poop';
      img.draggable = false;
      img.style.left = `${pos.x}%`;
      img.style.top  = `${pos.y}%`;
      room.appendChild(img);
    });
    this._lastPoopCount = count;
  }

  showMessage(text, type = 'info') {
    clearTimeout(this.msgTimer);
    this.msgEl.textContent = text;
    this.msgEl.className   = `status-message ${type}`;
    this.msgEl.classList.add('visible');
    this.msgTimer = setTimeout(() => this.msgEl.classList.remove('visible'), 2200);
  }

  flashAction(svgMarkup) {
    const el      = document.createElement('div');
    el.className  = 'action-flash';
    el.innerHTML  = svgMarkup;
    const room    = document.getElementById('room-container');
    room.appendChild(el);
    const petRect  = this.petSprite.getBoundingClientRect();
    const roomRect = room.getBoundingClientRect();
    el.style.left  = `${petRect.left - roomRect.left + 10}px`;
    el.style.top   = `${petRect.top  - roomRect.top  - 16}px`;
    setTimeout(() => el.remove(), 900);
  }
}
