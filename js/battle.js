// ターン制コマンドバトルシステム (v3.1.0 段階VFXタイムライン主導・自動進行完全保証版)

class BattleSystem {
    constructor(game) {
        this.game = game;
        this.active = false;
        this.enemy = null;
        this.enemyMaxHp = 0;
        this.enemyHp = 0;

        this.phase = 'START'; // 'START', 'COMMAND', 'SPELL_SELECT', 'PLAYER_ACT', 'ENEMY_ACT', 'DEFEAT_ANIM', 'VICTORY', 'DEFEAT'
        this.menuIndex = 0;
        this.spellIndex = 0;
        this.messageQueue = [];
        this.currentMessage = '';
        this.fullTextMessage = '';
        this.currentMessageItem = null;
        this.messageTimer = null;
        this.typingTimer = null;
        this.autoAdvanceDelay = 900; // ms

        this.flashScreen = false;
        this.flashColor = '#ffffff';
        this.enemyDefeatPending = false;
        this.sequenceActive = false;

        // 本番版 戦闘ビジュアルエフェクト＆モンスターモーションエンジン
        this.vfx = (typeof BattleVFX !== 'undefined') ? new BattleVFX() : null;
    }

    startBattle(enemyId) {
        this.clearTimers();
        const enemyData = ENEMIES[enemyId];
        this.enemy = { ...enemyData };
        this.enemyMaxHp = this.enemy.maxHp;
        this.enemyHp = this.enemy.maxHp;
        this.enemyDefeatPending = false;
        this.sequenceActive = false;
        this.active = true;
        this.phase = 'START';
        this.menuIndex = 0;
        this.spellIndex = 0;
        this.messageQueue = [];
        this.currentMessage = '';
        this.fullTextMessage = '';
        this.currentMessageItem = null;
        if (this.vfx) this.vfx.reset();

        this.flashScreen = true;
        this.flashColor = '#ffffff';
        setTimeout(() => { this.flashScreen = false; }, 180);

        audio.playEncounter();
        setTimeout(() => {
            if (this.active) {
                audio.playBGM(this.enemy.isBoss ? 'boss' : 'battle');
            }
        }, 150);

        this.queueMessage(`${this.enemy.name}が あらわれた！`, {
            onEnd: () => {
                this.phase = 'COMMAND';
            },
            duration: 1000
        });
    }

    clearTimers() {
        if (this.messageTimer) {
            clearTimeout(this.messageTimer);
            this.messageTimer = null;
        }
        if (this.typingTimer) {
            clearInterval(this.typingTimer);
            this.typingTimer = null;
        }
    }

    // 演出タイムライン同期用のメッセージ表示（タイマー競合ゼロ）
    showStageText(text) {
        this.clearTimers();
        this.currentMessageItem = null;
        this.fullTextMessage = text;
        this.currentMessage = '';
        let charIndex = 0;

        this.typingTimer = setInterval(() => {
            if (charIndex < this.fullTextMessage.length) {
                const char = this.fullTextMessage[charIndex];
                this.currentMessage += char;
                charIndex++;
                if (char !== ' ' && char !== '　' && char !== '！' && char !== '…' && char !== '？') {
                    audio.playTextChar();
                }
            } else {
                clearInterval(this.typingTimer);
                this.typingTimer = null;
            }
        }, 22);
    }

    queueMessage(text, options = {}) {
        const item = {
            text,
            onStart: options.onStart || null,
            onEnd: options.onEnd || null,
            duration: options.duration || this.autoAdvanceDelay
        };
        this.messageQueue.push(item);

        if (!this.currentMessageItem && !this.sequenceActive) {
            this.advanceMessage(true);
        }
    }

    // メッセージ進行 (自動タイマー fromTimer=true では文字送り中でも絶対に止まらず次へ進む)
    advanceMessage(fromTimer = false) {
        if (this.sequenceActive) {
            // 演出タイムライン実行中はボタンで文字送りだけ即時完了し、進行は壊さない
            if (!fromTimer && this.typingTimer) {
                clearInterval(this.typingTimer);
                this.typingTimer = null;
                this.currentMessage = this.fullTextMessage;
            }
            return;
        }

        // 手動入力時のみ、文字送り中なら一瞬で全文表示（自動タイマーは維持される）
        if (!fromTimer && this.typingTimer) {
            clearInterval(this.typingTimer);
            this.typingTimer = null;
            this.currentMessage = this.fullTextMessage;
            return;
        }

        this.clearTimers();

        if (this.currentMessageItem && this.currentMessageItem.onEnd) {
            const endCallback = this.currentMessageItem.onEnd;
            this.currentMessageItem.onEnd = null;
            endCallback();
        }

        if (this.sequenceActive) return;

        if (this.messageQueue.length > 0) {
            const item = this.messageQueue.shift();
            this.currentMessageItem = item;
            this.fullTextMessage = item.text;
            this.currentMessage = '';
            let charIndex = 0;

            if (item.onStart) {
                item.onStart();
            }

            this.typingTimer = setInterval(() => {
                if (charIndex < this.fullTextMessage.length) {
                    const char = this.fullTextMessage[charIndex];
                    this.currentMessage += char;
                    charIndex++;
                    if (char !== ' ' && char !== '　' && char !== '！' && char !== '…' && char !== '？') {
                        audio.playTextChar();
                    }
                } else {
                    clearInterval(this.typingTimer);
                    this.typingTimer = null;
                }
            }, 25);

            // 文字送り完了時間を下回らない安全な自動進行タイマー
            const minDuration = Math.max(item.duration, this.fullTextMessage.length * 25 + 320);
            this.messageTimer = setTimeout(() => {
                this.advanceMessage(true);
            }, minDuration);
        } else {
            this.currentMessageItem = null;
            this.currentMessage = '';
            this.fullTextMessage = '';

            if (this.phase === 'VICTORY') {
                this.active = false;
                this.clearTimers();
                if (this.enemy && this.enemy.isBoss) {
                    this.game.triggerEnding();
                } else {
                    this.endBattle(true);
                }
            }
        }
    }

    // プレイヤーコマンド決定
    selectCommand() {
        if (this.phase === 'COMMAND') {
            audio.playSelect();
            if (this.menuIndex === 0) {
                this.executePlayerAttack();
            } else if (this.menuIndex === 1) {
                this.executeRun();
            } else if (this.menuIndex === 2) {
                if (this.game.player.spells.length === 0) {
                    this.queueMessage('つかえる じゅもんが ない！', {
                        onEnd: () => { this.phase = 'COMMAND'; },
                        duration: 800
                    });
                } else {
                    this.phase = 'SPELL_SELECT';
                    this.spellIndex = 0;
                }
            } else if (this.menuIndex === 3) {
                this.executeItem();
            }
        } else if (this.phase === 'SPELL_SELECT') {
            const spellName = this.game.player.spells[this.spellIndex];
            const spell = SPELLS[spellName];
            if (this.game.player.mp < spell.mp) {
                audio.playCancel();
                this.queueMessage('MPが たりない！', {
                    onEnd: () => { this.phase = 'COMMAND'; },
                    duration: 800
                });
                return;
            }
            audio.playSelect();
            this.executePlayerSpell(spell);
        }
    }

    // プレイヤーの通常攻撃 (武器補正あり・段階VFXタイムライン)
    executePlayerAttack() {
        this.phase = 'PLAYER_ACT';
        this.sequenceActive = true;
        this.messageQueue = [];
        const p = this.game.player;
        const weaponAtk = (typeof WEAPONS !== 'undefined' && WEAPONS[p.equipment?.weapon]) ? WEAPONS[p.equipment.weapon].attack : 0;
        const totalAtk = p.attack + weaponAtk;
        const isCritical = Math.random() < 0.08;

        let damage = 0;
        if (isCritical) {
            damage = Math.floor(totalAtk * (0.95 + Math.random() * 0.3));
        } else {
            const base = (totalAtk / 2) - (this.enemy.defense / 4);
            const variance = Math.max(1, Math.floor(base * 0.25));
            damage = Math.max(1, Math.floor(base + (Math.random() * variance * 2 - variance)));
        }

        const isLethal = (this.enemyHp - damage) <= 0;
        this.showStageText(isCritical ? 'かいしんの いちげき！！' : 'ゆうしゃの こうげき！');

        const hooks = {
            onDamage: () => {
                if (!this.active) return;
                this.enemyHp = Math.max(0, this.enemyHp - damage);
                if (this.enemyHp <= 0) this.enemyDefeatPending = true;
                this.showStageText(`${this.enemy.name}に ${damage}の ダメージ！`);
            },
            onDone: () => {
                if (!this.active) return;
                this.sequenceActive = false;
                if (this.enemyHp <= 0) {
                    this.triggerDefeatSequence();
                } else {
                    this.startEnemyTurn();
                }
            }
        };

        if (this.vfx) {
            if (isCritical) {
                this.vfx.playCriticalSlash(damage, isLethal, hooks);
            } else {
                this.vfx.playNormalSlash(damage, isLethal, hooks);
            }
        } else {
            hooks.onDamage();
            hooks.onDone();
        }
    }

    // プレイヤーの呪文（段階VFXタイムライン・ベホイミはHP数値発光のみ・ボタン追加押し不要）
    executePlayerSpell(spell) {
        this.phase = 'PLAYER_ACT';
        this.sequenceActive = true;
        this.messageQueue = [];
        const p = this.game.player;
        p.mp -= spell.mp;
        this.showStageText(spell.msg);

        if (spell.type === 'heal') {
            const fromHp = p.hp;
            const healAmount = spell.power >= 900 ? p.maxHp : (spell.power + Math.floor(Math.random() * 8));
            const toHp = Math.min(p.maxHp, fromHp + healAmount);
            const isFull = toHp >= p.maxHp && spell.power >= 900;

            const hooks = {
                onHeal: () => {
                    if (!this.active) return;
                    p.hp = toHp;
                    this.showStageText(isFull ? 'HPが ぜんかいふくした！' : `HPが ${healAmount} かいふくした！`);
                },
                onDone: () => {
                    if (!this.active) return;
                    this.sequenceActive = false;
                    this.startEnemyTurn();
                }
            };

            if (this.vfx) {
                this.vfx.playPlayerHeal(fromHp, toHp, true, hooks);
            } else {
                hooks.onHeal();
                hooks.onDone();
            }
        } else if (spell.type === 'attack') {
            const damage = spell.power + Math.floor(Math.random() * 10);
            const isLethal = (this.enemyHp - damage) <= 0;

            const hooks = {
                onDamage: () => {
                    if (!this.active) return;
                    this.enemyHp = Math.max(0, this.enemyHp - damage);
                    if (this.enemyHp <= 0) this.enemyDefeatPending = true;
                    this.showStageText(`${this.enemy.name}に ${damage}の ダメージ！`);
                },
                onDone: () => {
                    if (!this.active) return;
                    this.sequenceActive = false;
                    if (this.enemyHp <= 0) {
                        this.triggerDefeatSequence();
                    } else {
                        this.startEnemyTurn();
                    }
                }
            };

            if (this.vfx) {
                this.vfx.playAttackSpell(spell.name, damage, isLethal, hooks);
            } else {
                hooks.onDamage();
                hooks.onDone();
            }
        }
    }

    // 逃走
    executeRun() {
        this.phase = 'PLAYER_ACT';
        audio.playRun();
        if (this.enemy.isBoss) {
            this.queueMessage(`しかし にげられない！`, {
                onEnd: () => { this.startEnemyTurn(); },
                duration: 850
            });
            return;
        }

        const runSuccess = Math.random() < 0.65;
        if (runSuccess) {
            this.queueMessage(`ゆうしゃは にげだした！`, {
                onEnd: () => { this.endBattle(false); },
                duration: 900
            });
        } else {
            this.queueMessage(`しかし まわりこまれてしまった！`, {
                onEnd: () => { this.startEnemyTurn(); },
                duration: 850
            });
        }
    }

    // どうぐ (せかいじゅのは / やくそう / まほうのせいすい：HP/MP数値発光演出)
    executeItem() {
        this.phase = 'PLAYER_ACT';
        const p = this.game.player;
        const herbs = p.items['やくそう'] || p.herbs || 0;
        const mpPotions = p.items['まほうのせいすい'] || 0;
        const leaves = p.items['せかいじゅのは'] || 0;

        const runHpItem = (useMsg, resultMsg, toHp) => {
            const fromHp = p.hp;
            this.sequenceActive = true;
            this.messageQueue = [];
            this.showStageText(useMsg);
            const hooks = {
                onHeal: () => {
                    if (!this.active) return;
                    p.hp = toHp;
                    this.showStageText(resultMsg);
                },
                onDone: () => {
                    if (!this.active) return;
                    this.sequenceActive = false;
                    this.startEnemyTurn();
                }
            };
            if (this.vfx) this.vfx.playPlayerHeal(fromHp, toHp, false, hooks);
            else { hooks.onHeal(); hooks.onDone(); }
        };

        const runMpItem = (mpAmount) => {
            const fromMp = p.mp;
            const toMp = Math.min(p.maxMp, fromMp + mpAmount);
            this.sequenceActive = true;
            this.messageQueue = [];
            this.showStageText('まほうのせいすいを つかった！');
            const hooks = {
                onHeal: () => {
                    if (!this.active) return;
                    p.mp = toMp;
                    this.showStageText(`MPが ${mpAmount} かいふくした！`);
                },
                onDone: () => {
                    if (!this.active) return;
                    this.sequenceActive = false;
                    this.startEnemyTurn();
                }
            };
            if (this.vfx) this.vfx.playPlayerMpHeal(fromMp, toMp, hooks);
            else { hooks.onHeal(); hooks.onDone(); }
        };

        if (p.hp <= Math.floor(p.maxHp * 0.3) && leaves > 0) {
            p.items['せかいじゅのは']--;
            runHpItem('せかいじゅのはを つかった！', 'HPが ぜんかいふくした！', p.maxHp);
        } else if (p.mp < p.maxMp && mpPotions > 0) {
            p.items['まほうのせいすい']--;
            runMpItem(20);
        } else if (herbs > 0) {
            if (p.items['やくそう'] > 0) p.items['やくそう']--;
            else p.herbs--;
            const healAmount = 35 + Math.floor(Math.random() * 8);
            runHpItem('やくそうを つかった！', `HPが ${healAmount} かいふくした！`, Math.min(p.maxHp, p.hp + healAmount));
        } else if (leaves > 0) {
            p.items['せかいじゅのは']--;
            runHpItem('せかいじゅのはを つかった！', 'HPが ぜんかいふくした！', p.maxHp);
        } else if (mpPotions > 0) {
            p.items['まほうのせいすい']--;
            runMpItem(20);
        } else {
            audio.playCancel();
            this.queueMessage(`つかえる どうぐを もっていない！`, {
                onEnd: () => { this.phase = 'COMMAND'; },
                duration: 850
            });
        }
    }

    // 敵のターン
    startEnemyTurn() {
        this.phase = 'ENEMY_ACT';
        this.executeSingleEnemyAction(() => {
            if (this.enemy.twoActions && this.game.player.hp > 0 && Math.random() < 0.7) {
                this.executeSingleEnemyAction(() => {
                    if (this.game.player.hp > 0) {
                        this.phase = 'COMMAND';
                    }
                });
            } else {
                if (this.game.player.hp > 0) {
                    this.phase = 'COMMAND';
                }
            }
        });
    }

    executeSingleEnemyAction(onComplete) {
        const e = this.enemy;
        const p = this.game.player;
        const shieldDef = (typeof SHIELDS !== 'undefined' && SHIELDS[p.equipment?.shield]) ? SHIELDS[p.equipment.shield].defense : 0;
        const totalDef = p.defense + shieldDef;

        this.sequenceActive = true;
        this.messageQueue = [];

        let attackMsg = '';
        let damage = 0;
        let kind = 'normal';

        // 特殊攻撃チェック (火の息、メガトンパンチ、激しい炎等)
        if (e.specialAttack && Math.random() < 0.45) {
            attackMsg = e.specialAttack.msg;
            damage = Math.max(5, Math.floor(e.specialAttack.power - (shieldDef / 3) + (Math.random() * 6 - 3)));
            const isBreath = /炎|火|ほのお|ブレス/.test((e.specialAttack.name || '') + (e.specialAttack.msg || ''));
            kind = isBreath ? 'breath' : 'normal';
        // 呪文チェック
        } else if (e.spells && e.spells.length > 0 && Math.random() < 0.5) {
            const spell = e.spells[0];
            if (spell.isHeal) {
                this.showStageText(`${e.name}は ${spell.name}を となえた！`);
                const hooks = {
                    onHeal: () => {
                        if (!this.active) return;
                        this.enemyHp = Math.min(this.enemyMaxHp, this.enemyHp + spell.power);
                        this.showStageText(`${e.name}の キズが かいふくした！`);
                    },
                    onDone: () => {
                        if (!this.active) return;
                        this.sequenceActive = false;
                        onComplete();
                    }
                };
                if (this.vfx) this.vfx.playEnemyHeal(spell.power, hooks);
                else { hooks.onHeal(); hooks.onDone(); }
                return;
            } else {
                attackMsg = `${e.name}は ${spell.name}を となえた！`;
                damage = Math.max(5, Math.floor(spell.power - (shieldDef / 3) + (Math.random() * 6 - 3)));
                kind = 'spell';
            }
        // 通常攻撃
        } else {
            attackMsg = `${e.name}の こうげき！`;
            const base = (e.attack / 2) - (totalDef / 4);
            const variance = Math.max(1, Math.floor(base * 0.25));
            damage = Math.max(1, Math.floor(base + (Math.random() * variance * 2 - variance)));
        }

        this.showStageText(attackMsg);

        const hooks = {
            onDamage: () => {
                if (!this.active) return;
                p.hp = Math.max(0, p.hp - damage);
                this.showStageText(`ゆうしゃは ${damage}の ダメージをうけた！`);
            },
            onDone: () => {
                if (!this.active) return;
                this.sequenceActive = false;
                if (p.hp <= 0) {
                    if (p.items && p.items['せかいじゅのは'] > 0) {
                        p.items['せかいじゅのは']--;
                        this.sequenceActive = true;
                        this.showStageText('しかし ふところの【せかいじゅのは】が まばゆくかがやいた！');
                        const reviveHooks = {
                            onHeal: () => {
                                if (!this.active) return;
                                p.hp = p.maxHp;
                                this.showStageText('ゆうしゃは いのちを とりもどした！');
                            },
                            onDone: () => {
                                if (!this.active) return;
                                this.sequenceActive = false;
                                onComplete();
                            }
                        };
                        if (this.vfx) this.vfx.playPlayerHeal(0, p.maxHp, false, reviveHooks);
                        else { reviveHooks.onHeal(); reviveHooks.onDone(); }
                    } else {
                        this.handleDefeat();
                    }
                } else {
                    onComplete();
                }
            }
        };

        if (this.vfx) {
            this.vfx.playEnemyAction(kind, damage, hooks);
        } else {
            hooks.onDamage();
            hooks.onDone();
        }
    }

    // 撃破クライマックス（BGM停止＋静寂の間 → 消滅SE＆18スライス分解 → 光の粒 → 勝利）
    triggerDefeatSequence() {
        if (this.phase === 'DEFEAT_ANIM' || this.phase === 'VICTORY') return;
        this.phase = 'DEFEAT_ANIM';
        this.sequenceActive = true;
        audio.stopBGM();

        if (this.vfx) {
            this.vfx.playDefeatSequence({
                onDone: () => {
                    if (!this.active || this.phase !== 'DEFEAT_ANIM') return;
                    this.sequenceActive = false;
                    this.enemyDefeatPending = false;
                    this.handleVictory();
                }
            });
        } else {
            this.sequenceActive = false;
            this.enemyDefeatPending = false;
            this.handleVictory();
        }
    }

    // 勝利処理 (ボスごとのストーリー進行フラグ)
    handleVictory() {
        this.phase = 'VICTORY';
        this.enemyDefeatPending = false;
        this.sequenceActive = false;
        this.messageQueue = [];
        this.currentMessageItem = null;
        audio.playVictory();
        this.queueMessage(`${this.enemy.name}を たおした！`, { duration: 1000 });
        this.queueMessage(`${this.enemy.exp}ポイントの けいけんちを かくとく！`, { duration: 900 });
        this.queueMessage(`${this.enemy.gold}ゴールドを てにいれた！`, { duration: 900 });

        this.game.player.exp += this.enemy.exp;
        this.game.player.gold += this.enemy.gold;

        // レベルアップ判定
        const nextLv = LEVEL_TABLE.find(l => l.level === this.game.player.level + 1);
        if (nextLv && this.game.player.exp >= nextLv.exp) {
            this.queueMessage(`なんと ゆうしゃの レベルが あがった！`, {
                onStart: () => {
                    audio.playLevelUp();
                    this.game.player.level = nextLv.level;
                    this.game.player.maxHp = nextLv.maxHp;
                    this.game.player.hp = nextLv.maxHp;
                    this.game.player.maxMp = nextLv.maxMp;
                    this.game.player.mp = nextLv.maxMp;
                    this.game.player.attack = nextLv.attack;
                    this.game.player.defense = nextLv.defense;
                    this.game.player.spells = [...nextLv.spells];
                },
                duration: 1200
            });

            this.queueMessage(`さいだいHPが ${nextLv.maxHp} になった！`, { duration: 900 });
            this.queueMessage(`こうげきりょくが ${nextLv.attack} になった！`, { duration: 900 });
            if (nextLv.spells.length > this.game.player.spells.length) {
                const newSpell = nextLv.spells[nextLv.spells.length - 1];
                this.queueMessage(`じゅもん「${newSpell}」を おぼえた！`, { duration: 1200 });
            }
        }

        // ボス撃破判定 & ストーリーフラグ付与
        if (this.enemy.isBoss) {
            if (this.enemy.id === 'dragon') {
                this.game.flags.boss1_cleared = true;
                this.queueMessage(`小ボス ドラゴンを たおした！`, { duration: 1200 });
                this.queueMessage(`ドラゴンの あとから【ぎんのかぎ】を てにいれた！`, { duration: 1400 });
                this.queueMessage(`みなみの せきしょの とびらが ひらかれた！`, {
                    onEnd: () => {
                        this.active = false;
                        this.clearTimers();
                        this.endBattle(true);
                    },
                    duration: 1500
                });
            } else if (this.enemy.id === 'golem') {
                this.game.flags.boss2_cleared = true;
                this.queueMessage(`中ボス ゴーレムを たおした！`, { duration: 1200 });
                this.queueMessage(`ゴーレムの からだから【にじのしずく】を てにいれた！`, { duration: 1400 });
                this.queueMessage(`うみに ひかりの にじのはしが かかった！`, {
                    onEnd: () => {
                        this.active = false;
                        this.clearTimers();
                        this.endBattle(true);
                    },
                    duration: 1500
                });
            } else if (this.enemy.id === 'dragon_boss') {
                this.game.flags.boss3_cleared = true;
                this.queueMessage(`ついに だいボス【しん・りゅうおう】を たおした！`, { duration: 1800 });
                this.queueMessage(`せかいに ひかりが もどり へいわが おとずれた！`, {
                    onEnd: () => {
                        this.active = false;
                        this.clearTimers();
                        this.game.triggerEnding();
                    },
                    duration: 2500
                });
            }
        }
    }

    // 全滅処理
    handleDefeat() {
        this.phase = 'DEFEAT';
        this.sequenceActive = false;
        this.clearTimers();
        if (this.vfx) this.vfx.clearTimers();
        this.messageQueue = [];
        this.currentMessageItem = null;
        audio.stopBGM();
        this.queueMessage(`ゆうしゃは ちからつきてしまった...`, {
            onEnd: () => {
                setTimeout(() => {
                    this.active = false;
                    this.clearTimers();
                    this.game.respawnAtCastle();
                }, 1000);
            },
            duration: 2000
        });
    }

    endBattle(won) {
        this.clearTimers();
        if (this.vfx) this.vfx.reset();
        this.enemyDefeatPending = false;
        this.sequenceActive = false;
        this.active = false;
        this.phase = 'START';
        this.currentMessage = '';
        this.fullTextMessage = '';
        this.currentMessageItem = null;
        this.messageQueue = [];
        this.game.safeSteps = 5;
        this.game.state = 'EXPLORE';
        audio.playBGM(this.game.currentMap.bgm);
    }
}
