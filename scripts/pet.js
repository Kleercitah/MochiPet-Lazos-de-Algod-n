import { EVOLUTION, DECAY } from './constants.js';

export class Pet {
  constructor(name) {
    this.name       = name;
    this.age        = 0;

    this.hunger     = 80;
    this.fun        = 80;
    this.health     = 100;
    this.hygiene    = 90;
    this.discipline = 80;
    this.energy     = 100;
    this.friendship = 0;
    this.friendshipLevel = 1;
    this.won        = false;

    this.stage      = 'LARVA_1';
    this.alive      = true;
    this.sleeping   = false;
    this.isSick     = false;

    this.needsSleep      = false;
    this.needsDiscipline = false;

    this.currentSprite = 'larva_1';
    this.tempSprite    = null;

    this.hasPoop       = false;
    this.poopPositions = [];

    this.coins         = 0;
    this.isPuppy       = false;
    this.hasBeachBg    = false;
    this.hasSpaceBg    = false;
    this.activeBackground = 'default';
  }

  tick() {
    if (!this.alive) return;
    this.age++;

    if (this.sleeping) {
      this.energy  = Math.min(100, this.energy  + 15);
      this.health  = Math.min(100, this.health  + 2);
      this.hunger  = Math.max(0,   this.hunger  - 1);
      if (this.energy >= 90) {
        this.sleeping   = false;
        this.needsSleep = false;
      }
      this._updateStage();
      this._resolveSprite();
      return;
    }

    this.hunger     = Math.max(0, this.hunger     + DECAY.hunger);
    this.fun        = Math.max(0, this.fun        + DECAY.fun);
    this.hygiene    = Math.max(0, this.hygiene    + DECAY.hygiene);
    this.energy     = Math.max(0, this.energy     + DECAY.energy);
    this.discipline = Math.max(0, this.discipline + DECAY.discipline);

    if (this.energy >= 95) this.sleepBonusGiven = false;

    if (this.fun < 35 || this.hygiene < 35) {
      this.discipline = Math.max(0, this.discipline - 2);
    }

    if (this.hunger < 15) {
      this.health = Math.max(0, this.health - 3);
      this.isSick = true;
    }

    if (this.poopPositions.length < 3) {
      const prob = this.hygiene < 25 ? 0.18
                 : this.hygiene < 50 ? 0.08
                 : 0.04;
      if (Math.random() < prob) {
        this._spawnPoop();
      }
    }

    if (this.hasPoop) {
      this.hygiene = Math.max(0, this.hygiene - this.poopPositions.length);
    }

    if (this.poopPositions.length >= 3) {
      this.health = Math.max(0, this.health - 2);
      this.isSick = true;
    }

    if (this.energy < 20) {
      this.needsSleep = true;
    } else if (this.energy > 60) {
      this.needsSleep = false;
    }

    if (this.discipline < 20) {
      this.needsDiscipline = true;
    } else if (this.discipline > 50) {
      this.needsDiscipline = false;
    }

    if (this.health > 75 && this.isSick) this.isSick = false;

    if (
      this.hunger  > 50 &&
      this.fun     > 50 &&
      this.hygiene > 50 &&
      this.health  > 50 &&
      this.energy  > 35
    ) {
      this._addFriendship(5);
    }

    if (this.health <= 0) this.alive = false;

    this._updateStage();
    this._resolveSprite();
  }

  _addFriendship(amount) {
    if (!this.alive || this.won) return;
    this.friendship += amount;
    while (this.friendship >= 100) {
      this.friendship -= 100;
      this.friendshipLevel++;
      if (this.friendshipLevel >= 30) {
        this.friendshipLevel = 30;
        this.friendship = 100;
        this.won = true;
        break;
      }
    }
  }

  gastarMonedas(cantidad) {
    if (this.coins < cantidad) return false;
    this.coins -= cantidad;
    return true;
  }

  feed() {
    if (!this.alive || this.sleeping || this.won) return 'sleeping';
    if (this.hunger >= 95) return 'full';
    this.hunger = Math.min(100, this.hunger + 30);
    this.health = Math.min(100, this.health + 5);
    this._addFriendship(20);
    if (this.isSick && this.health > 60) this.isSick = false;
    this.coins += 10;
    this._resolveSprite();
    return 'fed';
  }

  play() {
    if (!this.alive || this.sleeping || this.won) return 'sleeping';
    if (this.hunger < 15) return 'too_hungry';
    if (this.fun >= 95) return 'refuse';
    this.fun    = Math.min(100, this.fun    + 30);
    this._addFriendship(25);
    this.hunger = Math.max(0,   this.hunger - 5);
    this.energy = Math.max(0,   this.energy - 8);
    this.coins += 10;
    this._resolveSprite();
    return 'played';
  }

  clean() {
    if (!this.alive || this.won) return 'cleaned';
    if (!this.hasPoop && this.hygiene >= 95) return 'clean_already';
    this.hygiene       = Math.min(100, this.hygiene + 35);
    this.hasPoop       = false;
    this.poopPositions = [];
    this._addFriendship(15);
    this.coins += 10;
    this._resolveSprite();
    return 'cleaned';
  }

  medicate() {
    if (!this.alive || this.won) return 'medicated';
    if (!this.isSick) return 'healthy';
    this.health = Math.min(100, this.health + 35);
    this.isSick = false;
    this._addFriendship(15);
    this._resolveSprite();
    return 'medicated';
  }

  scold() {
    if (!this.alive || this.won) return 'disciplined';
    if (this.sleeping) return 'sleeping';
    const wasUnjust = this.discipline >= 90;
    this.discipline      = Math.min(100, this.discipline + 35);
    this.needsDiscipline = false;
    this.friendship = Math.max(0, this.friendship - (wasUnjust ? 10 : 2));
    this._resolveSprite();
    return wasUnjust ? 'not_needed' : 'disciplined';
  }

  sleep() {
    if (!this.alive || this.won) return this.sleeping ? 'woke_up' : 'sleeping';
    if (!this.sleeping && this.energy >= 90) return 'not_sleepy';
    this.sleeping = !this.sleeping;
    if (this.sleeping) {
      this.needsSleep = false;
      if (!this.sleepBonusGiven && this.energy < 80) {
        this._addFriendship(10);
        this.sleepBonusGiven = true;
      }
    }
    this._resolveSprite();
    return this.sleeping ? 'sleeping' : 'woke_up';
  }

  _spawnPoop() {
    this.poopPositions.push({
      x: 12 + Math.random() * 74,
      y: 40 + Math.random() * 32,
    });
    this.hasPoop = true;
  }

  _updateStage() {
    if      (this.friendshipLevel >= 10) this.stage = 'ADULT';
    else if (this.friendshipLevel >= 5)  this.stage = 'LARVA_2';
    else                                 this.stage = 'LARVA_1';
  }

  _resolveSprite() {
    if (!this.alive) { this.currentSprite = this.isPuppy ? 'dead_dog' : 'dead'; return; }

   
    if (this.stage !== 'ADULT') {
      if (this.isPuppy) {
        this.currentSprite = 'idle_dog';
      } else {
        this.currentSprite = this.stage === 'LARVA_2' ? 'larva_2' : 'larva_1';
      }
      return;
    }

    if (this.tempSprite) {
      this.currentSprite = this.isPuppy ? `${this.tempSprite}_dog` : this.tempSprite;
      return;
    }

    if (this.sleeping) {
      this.currentSprite = this.isPuppy ? 'sleepy_dog' : 'sleepy';
      return;
    }

    if (this.health < 30) {
      this.currentSprite = this.isPuppy ? 'sick_dog' : 'sick';
      return;
    }

    if (this.fun < 50) {
      this.currentSprite = this.isPuppy ? 'sad_dog' : 'sad';
      return;
    }

    if (this.health < 50) {
      this.currentSprite = this.isPuppy ? 'sad_dog' : 'sad';
      return;
    }

    if (this.discipline < 30) {
      this.currentSprite = this.isPuppy ? 'grumpy_dog' : 'grumpy';
      return;
    }

    if (this.stage !== 'ADULT') {
      if (this.isPuppy) {
        this.currentSprite = 'idle_dog';
      } else {
        this.currentSprite = this.stage === 'LARVA_2' ? 'larva_2' : 'larva_1';
      }
      return;
    }

    this.currentSprite = this.isPuppy ? 'idle_dog' : 'idle';
  }

  toJSON() { return { ...this }; }

  static fromJSON(data) {
    const p = new Pet(data.name);
    Object.assign(p, data);
    p.tempSprite = null;
    return p;
  }
}
