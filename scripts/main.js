import { Pet }      from './pet.js';
import { UI }       from './ui.js';
import { Movement } from './movement.js';
import { Sounds }   from './sounds.js';
import { saveGame, loadGame, clearGame } from './storage.js';
import { TICK_INTERVAL } from './constants.js';

let pet             = null;
let ui              = null;
let movement        = null;
let tickLoop        = null;
let tempSpriteTimer = null;

const FLASH_SVG = {
  feed: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 18 Q6 28 18 28 Q30 28 30 18 Z" fill="#f97316"/>
    <path d="M6 18 Q6 22 18 22 Q30 22 30 18 Z" fill="#fb923c"/>
    <line x1="24" y1="8" x2="28" y2="20" stroke="#e0c8a0" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="24" cy="7" r="3" fill="#e0c8a0"/>
    <line x1="13" y1="8" x2="13" y2="20" stroke="#e0c8a0" stroke-width="2" stroke-linecap="round"/>
    <line x1="10" y1="8" x2="10" y2="14" stroke="#e0c8a0" stroke-width="1.5" stroke-linecap="round"/>
    <line x1="16" y1="8" x2="16" y2="14" stroke="#e0c8a0" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,
  play: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="13" fill="#a855f7"/>
    <path d="M8 12 Q18 18 28 12" stroke="#7c3aed" stroke-width="1.5" fill="none"/>
    <path d="M8 24 Q18 18 28 24" stroke="#7c3aed" stroke-width="1.5" fill="none"/>
    <circle cx="23" cy="13" r="2.5" fill="rgba(255,255,255,0.35)"/>
  </svg>`,
  clean: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="18" width="20" height="13" rx="4" fill="#22d3ee"/>
    <rect x="8" y="18" width="20" height="5" rx="3" fill="#67e8f9"/>
    <circle cx="14" cy="13" r="3" fill="none" stroke="#22d3ee" stroke-width="1.5"/>
    <circle cx="22" cy="11" r="2" fill="none" stroke="#22d3ee" stroke-width="1.5"/>
    <circle cx="18" cy="7" r="1.5" fill="none" stroke="#22d3ee" stroke-width="1.2"/>
  </svg>`,
  medicate: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="14" width="20" height="8" rx="4" fill="#ec4899"/>
    <rect x="8" y="14" width="10" height="8" rx="4" fill="#f9a8d4"/>
    <rect x="16.5" y="8" width="3" height="10" rx="1.5" fill="white" opacity=".9"/>
    <rect x="11" y="13.5" width="14" height="3" rx="1.5" fill="white" opacity=".9"/>
  </svg>`,
  discipline: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 5 L11 20 H18 L16 31 L25 16 H18 L20 5Z" fill="#facc15"/>
    <circle cx="18" cy="14" r="2" fill="rgba(255,255,255,0.35)"/>
  </svg>`,
  sleep: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <path d="M22 8 A12 12 0 1 0 22 28 A9 9 0 1 1 22 8Z" fill="#818cf8"/>
    <circle cx="27" cy="10" r="1.5" fill="#e0e7ff"/>
    <circle cx="29" cy="16" r="1" fill="#e0e7ff"/>
  </svg>`,
  coins: `<svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
    <circle cx="18" cy="18" r="13" fill="#facc15"/>
    <circle cx="18" cy="18" r="10" fill="#fbbf24"/>
    <text x="18" y="23" text-anchor="middle" font-size="13" fill="#92400e" font-family="sans-serif" font-weight="bold">🪙</text>
  </svg>`,
};

const MESSAGES = {
  fed:           { text: '¡Qué rico! ¡Gracias por darme de comer!',   type: 'success' },
  played:        { text: '¡Woohoo! ¡Me encanta jugar contigo!',        type: 'success' },
  cleaned:       { text: '¡Ahora huelo a flores!',                     type: 'success' },
  medicated:     { text: 'Me siento mejor... ¡Gracias!',              type: 'success' },
  disciplined:   { text: 'Está bien... me portaré mejor.',             type: 'warning' },
  sleeping:      { text: 'Zzz... déjame dormir...',                    type: 'info'    },
  too_hungry:    { text: 'Tengo mucha hambre para jugar...',           type: 'warning' },
  woke_up:       { text: '¡Buenos días! ¡Listo para la aventura!',     type: 'success' },
  not_needed:    { text: '¡No he hecho nada malo!',                    type: 'info'    },
  full:          { text: '¡No, gracias, ya estoy lleno!',              type: 'info'    },
  refuse:        { text: '¡Uff, ya me cansé de jugar!',                type: 'info'    },
  clean_already: { text: '¡La habitación ya está impecable!',          type: 'info'    },
  healthy:       { text: '¡Estoy sano, no necesito medicinas!',        type: 'info'    },
  not_sleepy:    { text: '¡No tengo sueño todavía!',                   type: 'info'    },
};

function setTempSprite(sprite, durationMs = 2000) {
  if (!pet || !pet.alive) return;
  clearTimeout(tempSpriteTimer);
  pet.tempSprite = sprite;
  pet._resolveSprite();
  ui.update(pet);
  tempSpriteTimer = setTimeout(() => {
    pet.tempSprite = null;
    pet._resolveSprite();
    ui.update(pet);
  }, durationMs);
}

function startGame(name, fromSave = false, saveData = null) {
  pet = fromSave && saveData ? Pet.fromJSON(saveData) : new Pet(name);
  ui  = new UI();
  ui.showGame();

  const roomEl = document.getElementById('room-container');
  const sprite = document.getElementById('pet-sprite');
  movement = new Movement(roomEl, sprite);

  if (pet.sleeping) movement.pause();

  ui.update(pet);

  clearInterval(tickLoop);
  tickLoop = setInterval(() => {
    if (!pet.alive) {
      clearInterval(tickLoop);
      Sounds.death();
      ui.showDead(pet.name);
      movement.pause();
      return;
    }

    const prevStage   = pet.stage;
    const wasSleeping = pet.sleeping;

    pet.tick();
    saveGame(pet);
    ui.update(pet);

    if (pet.won) {
      clearInterval(tickLoop);
      Sounds.evolve();
      movement.pause();
      return;
    }

    if (wasSleeping && !pet.sleeping) {
      movement.resume();
      Sounds.wakeUp();
      ui.showMessage('¡Buenos días! ¡Listo para la aventura!', 'success');
    }

    if (!pet.sleeping && (
      pet.needsDiscipline ||
      pet.hunger  < 15   ||
      pet.health  < 20   ||
      pet.needsSleep
    )) {
      Sounds.alert();
    }

    checkEvolve(prevStage);
  }, TICK_INTERVAL);
}

function checkEvolve(prevStage) {
  if (pet.stage !== prevStage) {
    const labels = { LARVA_1: 'Larva I', LARVA_2: 'Larva II', ADULT: '¡Adulto!' };
    showEvolutionBanner(labels[pet.stage]);
  }
}

function showEvolutionBanner(label) {
  Sounds.evolve();
  document.getElementById('evolution-text').textContent = `¡Evolucionó a ${label}!`;
  document.getElementById('evolution-banner').classList.add('visible');
  setTimeout(() => document.getElementById('evolution-banner').classList.remove('visible'), 3800);
  movement.center();
}

function bindButtons() {
  const actions = {

    'btn-feed': () => {
      const r = pet.feed();
      handleResult(r);
      if (r === 'fed') {
        Sounds.feed();
        ui.flashAction(FLASH_SVG.feed);
        setTempSprite('eating', 2000);
      } else {
        Sounds.error();
      }
    },

    'btn-play': () => {
      const r = pet.play();
      handleResult(r);
      if (r === 'played') {
        Sounds.play();
        ui.flashAction(FLASH_SVG.play);
        setTempSprite('playing', 2200);
      } else {
        Sounds.error();
      }
    },

    'btn-clean': () => {
      const r = pet.clean();
      handleResult(r, 'cleaned');
      if (r === 'clean_already') {
        Sounds.error();
        return;
      }
      Sounds.clean();
      ui.flashAction(FLASH_SVG.clean);
    },

    'btn-medicate': () => {
      const r = pet.medicate();
      handleResult(r, 'medicated');
      if (r === 'healthy') {
        Sounds.error();
        return;
      }
      Sounds.medicate();
      ui.flashAction(FLASH_SVG.medicate);
    },

    'btn-discipline': () => {
      const r = pet.scold();
      handleResult(r, 'disciplined');
      if (r === 'sleeping') {
        Sounds.error();
        return;
      }
      if (r === 'not_needed') {
        Sounds.error();
      } else {
        Sounds.discipline();
      }
      ui.flashAction(FLASH_SVG.discipline);
      setTempSprite('grumpy', 1800);
    },

    'btn-sleep': () => {
      const r = pet.sleep();
      handleResult(r);
      if (r === 'not_sleepy') {
        Sounds.error();
        return;
      }
      if (r === 'sleeping') {
        Sounds.sleep();
        movement.pause();
      } else {
        Sounds.wakeUp();
        movement.resume();
      }
      ui.flashAction(FLASH_SVG.sleep);
    },

  };

  let lastClickTime = 0;

  for (const [id, fn] of Object.entries(actions)) {
    document.getElementById(id)?.addEventListener('click', () => {
      const now = Date.now();
      if (now - lastClickTime < 600) return;
      if (!pet?.alive || pet?.won) return;
      lastClickTime = now;
      Sounds.click();
      fn();
      ui.update(pet);
      saveGame(pet);
      if (pet.won) {
        clearInterval(tickLoop);
        Sounds.evolve();
        movement.pause();
      }
    });
  }
}

function bindShop() {
  document.getElementById('btn-buy-beach')?.addEventListener('click', () => {
    if (!pet?.alive || pet?.won) return;
    Sounds.click();
    if (pet.hasBeachBg) {
      pet.activeBackground = pet.activeBackground === 'beach' ? 'default' : 'beach';
      ui.update(pet);
      saveGame(pet);
      return;
    }
    if (pet.gastarMonedas(100)) {
      pet.hasBeachBg = true;
      pet.activeBackground = 'beach';
      ui.showMessage('¡Fondo de playa desbloqueado! 🏖️', 'success');
      ui.flashAction(FLASH_SVG.coins);
    } else {
      Sounds.error();
      ui.showMessage('¡No tienes monedas suficientes! Necesitas 100🪙', 'warning');
    }
    ui.update(pet);
    saveGame(pet);
  });

  document.getElementById('btn-buy-space')?.addEventListener('click', () => {
    if (!pet?.alive || pet?.won) return;
    Sounds.click();
    if (pet.hasSpaceBg) {
      pet.activeBackground = pet.activeBackground === 'space' ? 'default' : 'space';
      ui.update(pet);
      saveGame(pet);
      return;
    }
    if (pet.gastarMonedas(200)) {
      pet.hasSpaceBg = true;
      pet.activeBackground = 'space';
      ui.showMessage('¡Fondo espacial desbloqueado! 🚀', 'success');
      ui.flashAction(FLASH_SVG.coins);
    } else {
      Sounds.error();
      ui.showMessage('¡No tienes monedas suficientes! Necesitas 200🪙', 'warning');
    }
    ui.update(pet);
    saveGame(pet);
  });

  document.getElementById('btn-buy-puppy')?.addEventListener('click', () => {
    if (!pet?.alive || pet?.won || pet.isPuppy) return;
    Sounds.click();
    if (pet.gastarMonedas(500)) {
      pet.isPuppy = true;
      pet._resolveSprite();
      ui.showMessage('¡Ahora eres un perrito! 🐶', 'success');
      ui.flashAction(FLASH_SVG.coins);
    } else {
      Sounds.error();
      ui.showMessage('¡No tienes monedas suficientes! Necesitas 500🪙', 'warning');
    }
    ui.update(pet);
    saveGame(pet);
  });

  document.getElementById('btn-shop-toggle')?.addEventListener('click', () => {
    Sounds.click();
    const panel = document.getElementById('shop-panel');
    if (panel) panel.classList.toggle('hidden');
  });
}

function bindArcade() {
  document.getElementById('btn-arcade')?.addEventListener('click', () => {
    if (!pet?.alive || pet?.won) return;
    Sounds.click();
    const modal = document.getElementById('arcade-modal');
    if (modal) modal.classList.toggle('hidden');
    startRPSGame();
  });

  document.getElementById('btn-arcade-close')?.addEventListener('click', () => {
    Sounds.click();
    document.getElementById('arcade-modal')?.classList.add('hidden');
  });
}

function startRPSGame() {
  const choices   = ['✊ Piedra', '✋ Papel', '✌️ Tijera'];
  const resultEl  = document.getElementById('arcade-result');
  const btnsEl    = document.getElementById('arcade-choices');

  if (!btnsEl) return;

  btnsEl.innerHTML = '';
  if (resultEl) resultEl.textContent = '¡Elige tu jugada!';

  choices.forEach((choice, i) => {
    const btn = document.createElement('button');
    btn.textContent = choice;
    btn.className   = 'arcade-choice-btn';
    btn.addEventListener('click', () => {
      const cpuIndex  = Math.floor(Math.random() * 3);
      const cpuChoice = choices[cpuIndex];
      const win = (i === 0 && cpuIndex === 2) ||
                  (i === 1 && cpuIndex === 0) ||
                  (i === 2 && cpuIndex === 1);
      const tie = i === cpuIndex;

      let msg = '';
      if (tie) {
        msg = `¡Empate! Tú: ${choice} — CPU: ${cpuChoice}. Sin premio esta vez.`;
        if (resultEl) resultEl.textContent = msg;
      } else if (win) {
        const premio = 50;
        pet.coins += premio;
        saveGame(pet);
        ui.update(pet);
        msg = `¡Ganaste! Tú: ${choice} — CPU: ${cpuChoice}. +${premio}🪙`;
        if (resultEl) resultEl.textContent = msg;
        ui.showMessage(`¡Premio! +${premio}🪙`, 'success');
        ui.flashAction(FLASH_SVG.coins);
      } else {
        msg = `¡Perdiste! Tú: ${choice} — CPU: ${cpuChoice}. ¡Intenta de nuevo!`;
        if (resultEl) resultEl.textContent = msg;
        Sounds.error();
      }

      setTimeout(() => startRPSGame(), 1800);
    });
    btnsEl.appendChild(btn);
  });
}

function handleResult(result, fallback) {
  const msg = MESSAGES[result] || MESSAGES[fallback];
  if (msg) ui.showMessage(msg.text, msg.type);
}

function bindStartScreen() {
  const btnNew    = document.getElementById('btn-new-game');
  const btnLoad   = document.getElementById('btn-load-game');
  const nameInput = document.getElementById('pet-name-input');

  const saved = loadGame();
  if (saved) {
    btnLoad?.classList.remove('hidden');
    const el = document.getElementById('saved-name');
    if (el) el.textContent = saved.name;
  }

  btnNew.addEventListener('click', () => {
    const name = nameInput.value.trim();
    if (!name) {
      Sounds.error();
      nameInput.classList.add('shake');
      nameInput.placeholder = '¡Escribe un nombre!';
      setTimeout(() => nameInput.classList.remove('shake'), 500);
      return;
    }
    Sounds.click();
    clearGame();
    startGame(name);
    bindButtons();
    bindShop();
    bindArcade();
  });

  btnLoad?.addEventListener('click', () => {
    const data = loadGame();
    if (data) {
      Sounds.click();
      startGame(data.name, true, data);
      bindButtons();
      bindShop();
      bindArcade();
    }
  });

  document.getElementById('btn-restart')?.addEventListener('click', () => {
    Sounds.click();
    clearGame();
    location.reload();
  });

  document.getElementById('btn-victory-restart')?.addEventListener('click', () => {
    Sounds.click();
    clearGame();
    location.reload();
  });

  document.querySelector('.egg-anim')?.addEventListener('click', () => Sounds.feed());
}

document.addEventListener('DOMContentLoaded', () => {
  const ui0 = new UI();
  ui0.showStart();
  bindStartScreen();
});
