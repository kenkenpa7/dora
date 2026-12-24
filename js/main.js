// メインゲームコントローラー & ループ (v3.1.0)

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;

        this.version = 'Ver 3.1.1';
        this.SAVE_SCHEMA_VERSION = 1; // 破壊的アップデート時の安全リセット用スキーマバージョン
        this.titleMenuIndex = 0;      // タイトルメニュー (0: ぼうけんをつづける, 1: さいしょからはじめる)
        this.openedChests = [];       // 開封済み宝箱 [{ mapId, x, y }]
        this.saveNotification = null; // セーブ通知表示用 { text, time }
        this.noEncounter = false;
        this.state = 'TITLE'; // 'TITLE', 'EXPLORE', 'TALK', 'SHOP', 'BATTLE', 'ENDING'
        
        // プレイヤー初期ステータス
        this.player = {
            name: 'ゆうしゃ',
            x: 10,
            y: 6,
            dir: 'up',
            walkFrame: 0,
            stepCount: 0,
            level: 1,
            exp: 0,
            hp: 20,
            maxHp: 20,
            mp: 0,
            maxMp: 0,
            attack: 8,
            defense: 4,
            agility: 5,
            gold: 60,
            equipment: {
                weapon: 'ひのきのぼう',
                shield: null
            },
            items: {
                'やくそう': 2,
                'まほうのせいすい': 0,
                'せかいじゅのは': 0
            },
            herbs: 2,
            spells: []
        };

        // ストーリー進行フラグ
        this.flags = {
            boss1_cleared: false, // 小ボス: ドラゴン撃破 -> 銀の鍵
            boss2_cleared: false, // 中ボス: ゴーレム撃破 -> 虹のしずく
            boss3_cleared: false  // 大ボス: 真・竜王撃破 -> エンディング
        };

        this.currentMap = MAPS.castle;
        this.battle = new BattleSystem(this);
        this.safeSteps = 5; // 戦闘後の猶予歩数

        // 会話・ショップステート
        this.dialogQueue = [];
        this.currentDialog = '';
        this.fullDialog = '';
        this.dialogTypingTimer = null;
        this.talkingNpc = null;
        this.innFade = 0;
        this.mapFade = 0;
        this.areaBanner = null;
        this.camera = { x: this.player.x, y: this.player.y };

        this.shopNpc = null;
        this.shopItems = [];
        this.shopIndex = 0;

        // キー入力状態
        this.keys = {};
        this.lastMoveTime = 0;
        this.moveCooldown = 150; // ms

        // カメラ位置
        this.camera = { x: 0, y: 0 };

        this.initInput();
        this.gameLoop = this.gameLoop.bind(this);
        requestAnimationFrame(this.gameLoop);
    }

    // --- セーブ ＆ ロード管理 (安全強制リセット機構付き) ---
    saveGame() {
        const saveData = {
            schemaVersion: this.SAVE_SCHEMA_VERSION,
            savedAt: Date.now(),
            gameVersion: this.version,
            player: {
                name: this.player.name,
                x: this.player.x,
                y: this.player.y,
                dir: this.player.dir,
                level: this.player.level,
                exp: this.player.exp,
                hp: this.player.hp,
                maxHp: this.player.maxHp,
                mp: this.player.mp,
                maxMp: this.player.maxMp,
                attack: this.player.attack,
                defense: this.player.defense,
                agility: this.player.agility,
                gold: this.player.gold,
                equipment: { ...this.player.equipment },
                items: { ...this.player.items },
                spells: [...this.player.spells]
            },
            flags: { ...this.flags },
            currentMapId: this.currentMap.id,
            openedChests: [...this.openedChests]
        };

        try {
            localStorage.setItem('dora_save_data', JSON.stringify(saveData));
            return true;
        } catch (e) {
            console.error('セーブデータの保存に失敗しました:', e);
            return false;
        }
    }

    loadSaveData() {
        try {
            const raw = localStorage.getItem('dora_save_data');
            if (!raw) return null;
            const data = JSON.parse(raw);

            // スキーマバージョンの厳格検証 (破壊的変更時の安全強制リセット)
            if (!data || data.schemaVersion !== this.SAVE_SCHEMA_VERSION) {
                console.warn('⚠️ セーブデータが旧バージョンまたは互換性がないため、安全のためにリセットしました。');
                try { localStorage.removeItem('dora_save_data'); } catch (_) {}
                return null;
            }
            return data;
        } catch (e) {
            console.error('⚠️ セーブデータの破損を検知したため安全にリセットしました:', e);
            try { localStorage.removeItem('dora_save_data'); } catch (_) {}
            return null;
        }
    }

    continueGame() {
        const data = this.loadSaveData();
        if (!data) {
            this.startGame();
            return;
        }
        audio.playSelect();
        this.applySaveData(data);
    }

    applySaveData(data) {
        if (!data || !data.player) return;

        // プレイヤー情報復元
        Object.assign(this.player, data.player);

        // フラグ復元
        Object.assign(this.flags, data.flags || {});

        // 開封済み宝箱復元
        this.openedChests = data.openedChests || [];
        this.openedChests.forEach(c => {
            if (MAPS[c.mapId] && MAPS[c.mapId].data[c.y]) {
                MAPS[c.mapId].data[c.y][c.x] = TILE.CHEST_OPEN;
            }
        });

        // マップ復元
        const mapId = data.currentMapId || 'castle';
        this.currentMap = MAPS[mapId] || MAPS.castle;

        // マップ改装後の旧セーブ座標が通行不可マスに埋まらないよう安全補正
        if (!this.isWalkable(this.player.x, this.player.y)) {
            const safe = this.findSafeSpawn(mapId);
            this.player.x = safe.x;
            this.player.y = safe.y;
        }

        this.state = 'EXPLORE';
        audio.playBGM(this.currentMap.bgm);
        this.triggerMapTransition(this.currentMap.name);
        this.showSaveNotification(`冒険を再開した！ (LV ${this.player.level} / ${this.player.gold}G)`);
    }

    // 旧セーブデータ復元時の壁埋まり防止用：対象マップの安全な通行可能座標を返す
    findSafeSpawn(mapId) {
        const preferred = {
            castle: { x: 10, y: 6 },
            town: { x: 9, y: 19 }
        };
        if (preferred[mapId] && this.isWalkable(preferred[mapId].x, preferred[mapId].y)) {
            return preferred[mapId];
        }
        const fallback = this.currentMap.portals && this.currentMap.portals[0];
        if (fallback) {
            const candidates = [
                { x: fallback.x, y: fallback.y - 1 },
                { x: fallback.x, y: fallback.y + 1 },
                { x: fallback.x - 1, y: fallback.y },
                { x: fallback.x + 1, y: fallback.y }
            ];
            for (const c of candidates) {
                if (this.isWalkable(c.x, c.y)) return c;
            }
        }
        for (let y = 1; y < this.currentMap.height - 1; y++) {
            for (let x = 1; x < this.currentMap.width - 1; x++) {
                if (this.isWalkable(x, y)) return { x, y };
            }
        }
        return { x: 1, y: 1 };
    }

    quickSave() {
        if (this.state !== 'EXPLORE') {
            audio.playCancel();
            this.showSaveNotification('いまは セーブできません！');
            return;
        }

        const success = this.saveGame();
        if (success) {
            audio.playLevelUp(); // ドラクエ風セーブファンファーレ音
            this.showSaveNotification(`冒険の書に 記録しました！ (LV ${this.player.level})`);
        } else {
            audio.playCancel();
            this.showSaveNotification('セーブに 失敗しました！');
        }
    }

    showSaveNotification(msg) {
        this.saveNotification = {
            text: msg,
            time: Date.now() + 2400
        };
    }

    triggerMapTransition(areaName) {
        this.mapFade = 1.0;
        if (this.camera) {
            this.camera.x = this.player.x;
            this.camera.y = this.player.y;
        }
        if (areaName) {
            this.areaBanner = {
                name: areaName,
                startTime: Date.now(),
                duration: 2800
            };
        }
    }

    // ボスが撃破済みかどうか判定
    isNpcActive(npc) {
        if (!npc) return false;
        if (npc.bossId === 'boss1' && this.flags.boss1_cleared) return false;
        if (npc.bossId === 'boss2' && this.flags.boss2_cleared) return false;
        if (npc.bossId === 'boss3' && this.flags.boss3_cleared) return false;
        return true;
    }

    // 入力イベント設定
    initInput() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.key] = true;
            this.handleActionInput(e.key);
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.key] = false;
        });

        const bindBtn = (id, keyName) => {
            const btn = document.getElementById(id);
            if (!btn) return;

            const handlePress = (ev) => {
                ev.preventDefault();
                audio.init();
                this.keys[keyName] = true;
                this.handleActionInput(keyName);
            };

            const handleRelease = (ev) => {
                ev.preventDefault();
                this.keys[keyName] = false;
            };

            btn.addEventListener('pointerdown', handlePress);
            btn.addEventListener('pointerup', handleRelease);
            btn.addEventListener('pointerleave', handleRelease);
            btn.addEventListener('pointercancel', handleRelease);
        };

        bindBtn('btnUp', 'ArrowUp');
        bindBtn('btnDown', 'ArrowDown');
        bindBtn('btnLeft', 'ArrowLeft');
        bindBtn('btnRight', 'ArrowRight');
        bindBtn('btnA', 'Enter');
        bindBtn('btnB', 'Escape');

        this.canvas.addEventListener('click', (e) => {
            audio.init();
            if (this.state === 'TITLE') {
                const saveData = this.loadSaveData();
                if (saveData && saveData.player) {
                    const rect = this.canvas.getBoundingClientRect();
                    const scaleY = this.canvas.height / rect.height;
                    const clickY = (e.clientY - rect.top) * scaleY;
                    if (clickY >= 445) {
                        // さいしょからはじめる
                        audio.playSelect();
                        this.startGame();
                    } else {
                        // ぼうけんをつづける
                        this.continueGame();
                    }
                } else {
                    this.startGame();
                }
            } else if (this.state === 'TALK') {
                audio.playCursor();
                this.advanceDialog();
            } else if (this.state === 'SHOP') {
                this.selectShopItem();
            } else if (this.state === 'BATTLE') {
                this.handleActionInput('Enter');
            } else if (this.state === 'ENDING') {
                location.reload();
            }
        });

        window.addEventListener('pointerdown', () => {
            if (this.state === 'ENDING') {
                location.reload();
            }
        });
    }

    startGame() {
        audio.playBGM('opening');
        audio.playSelect();

        this.currentMap = MAPS.castle;
        this.player.x = 10;
        this.player.y = 6;
        this.player.dir = 'up';
        this.triggerMapTransition(this.currentMap.name);

        this.state = 'TALK';
        const kingNpc = this.currentMap.npcs.find(n => n.id === 'king') || { name: '王様' };
        this.talkingNpc = kingNpc;
        this.dialogQueue = [
            { text: 'おお勇者よ！よくぞ参った！', isOpening: true },
            { text: '魔王が解き放った凶悪な魔物たちが世界を脅かしておる。', isOpening: true },
            { text: 'まずは南の【試練の洞窟】に潜む小ボス「ドラゴン」を倒し、【銀の鍵】を手に入れるのじゃ！', isOpening: true },
            { text: '東の【マイラの町】で武器や盾、やくそうを買い揃えて旅立つが良い！', isOpening: true }
        ];
        this.advanceDialog();
    }

    handleActionInput(key) {
        audio.init();

        if (this.state === 'TITLE') {
            const saveData = this.loadSaveData();
            if (saveData && saveData.player) {
                if (['ArrowUp', 'w', 'W', 'ArrowLeft', 'a', 'A'].includes(key)) {
                    audio.playCursor();
                    this.titleMenuIndex = 0; // つづきから
                } else if (['ArrowDown', 's', 'S', 'ArrowRight', 'd', 'D'].includes(key)) {
                    audio.playCursor();
                    this.titleMenuIndex = 1; // はじめから
                } else if (['Enter', ' ', 'z', 'Z'].includes(key)) {
                    if (this.titleMenuIndex === 0) {
                        this.continueGame();
                    } else {
                        audio.playSelect();
                        this.startGame();
                    }
                }
            } else {
                if (['Enter', ' ', 'z', 'Z'].includes(key)) {
                    this.startGame();
                }
            }
            return;
        }

        if (this.state === 'ENDING') {
            if (['Enter', ' ', 'z', 'Z'].includes(key)) {
                location.reload();
            }
            return;
        }

        // ショップメニュー操作
        if (this.state === 'SHOP') {
            if (['ArrowUp', 'w', 'W', 'ArrowLeft', 'a', 'A'].includes(key)) {
                audio.playCursor();
                this.shopIndex = (this.shopIndex - 1 + this.shopItems.length) % this.shopItems.length;
            } else if (['ArrowDown', 's', 'S', 'ArrowRight', 'd', 'D'].includes(key)) {
                audio.playCursor();
                this.shopIndex = (this.shopIndex + 1) % this.shopItems.length;
            } else if (['Enter', ' ', 'z', 'Z'].includes(key)) {
                this.selectShopItem();
            } else if (['Escape', 'x', 'X'].includes(key)) {
                audio.playCancel();
                this.closeShop();
            }
            return;
        }

        // バトル時の入力
        if (this.state === 'BATTLE') {
            if (['ArrowUp', 'w', 'W', 'ArrowLeft', 'a', 'A'].includes(key)) {
                if (this.battle.phase === 'COMMAND') {
                    this.battle.menuIndex = (this.battle.menuIndex - 1 + 4) % 4;
                    audio.playCursor();
                } else if (this.battle.phase === 'SPELL_SELECT') {
                    this.battle.spellIndex = Math.max(0, this.battle.spellIndex - 1);
                    audio.playCursor();
                }
            } else if (['ArrowDown', 's', 'S', 'ArrowRight', 'd', 'D'].includes(key)) {
                if (this.battle.phase === 'COMMAND') {
                    this.battle.menuIndex = (this.battle.menuIndex + 1) % 4;
                    audio.playCursor();
                } else if (this.battle.phase === 'SPELL_SELECT') {
                    this.battle.spellIndex = Math.min(this.player.spells.length - 1, this.battle.spellIndex + 1);
                    audio.playCursor();
                }
            } else if (['Enter', ' ', 'z', 'Z'].includes(key)) {
                if (this.battle.phase === 'COMMAND' || this.battle.phase === 'SPELL_SELECT') {
                    this.battle.selectCommand();
                } else {
                    this.battle.advanceMessage();
                }
            } else if (['Escape', 'x', 'X'].includes(key)) {
                if (this.battle.phase === 'SPELL_SELECT') {
                    audio.playCancel();
                    this.battle.phase = 'COMMAND';
                }
            }
            return;
        }

        // 会話時の入力
        if (this.state === 'TALK') {
            if (['Enter', ' ', 'z', 'Z'].includes(key)) {
                audio.playCursor();
                this.advanceDialog();
            } else if (['Escape', 'x', 'X'].includes(key)) {
                audio.playCancel();
                this.dialogQueue = [];
                this.advanceDialog();
            }
            return;
        }

        // フィールド探索時の入力
        if (this.state === 'EXPLORE') {
            if (['Enter', ' ', 'z', 'Z'].includes(key)) {
                this.checkInteraction();
            }
        }
    }

    // NPCや正面のオブジェクト・宝箱を調べる
    checkInteraction() {
        let targetX = this.player.x;
        let targetY = this.player.y;
        if (this.player.dir === 'up') targetY--;
        if (this.player.dir === 'down') targetY++;
        if (this.player.dir === 'left') targetX--;
        if (this.player.dir === 'right') targetX++;

        // NPCチェック (撃破済みボスは除外)
        const npc = this.currentMap.npcs.find(n => n.x === targetX && n.y === targetY && this.isNpcActive(n));
        if (npc) {
            audio.playSelect();
            if (npc.isBoss) {
                this.state = 'BATTLE';
                this.battle.startBattle(npc.enemyId || 'dragon');
                return;
            }

            if (npc.isShop) {
                // ショップメニューを開く
                this.openShop(npc);
                return;
            }

            this.state = 'TALK';
            this.talkingNpc = npc;

            if (npc.isInn) {
                this.dialogQueue = [
                    { text: '旅の宿屋へようこそ！ ひと晩 泊まっていきなされ。' },
                    { 
                        text: '…… (Zzz…… おやすみなさい……)', 
                        action: () => {
                            audio.playInn();
                            this.innFade = 1.0;
                            const fadeInterval = setInterval(() => {
                                this.innFade -= 0.04;
                                if (this.innFade <= 0) {
                                    this.innFade = 0;
                                    clearInterval(fadeInterval);
                                }
                            }, 90);
                            this.player.hp = this.player.maxHp;
                            this.player.mp = this.player.maxMp;
                        }
                    },
                    { text: 'おはようございます！ HPと MPが ぜんかいふく した！ またどうぞ！' }
                ];
            } else if (npc.id === 'king') {
                const baseDialog = npc.dialog || ['そなたの旅に 光あれ！'];
                this.dialogQueue = baseDialog.map(t => ({ text: t }));
                this.dialogQueue.push({
                    text: 'これまでの 旅の記録を 冒険の書に 書き残しましたぞ！',
                    action: () => {
                        this.saveGame();
                        audio.playLevelUp();
                    }
                });
                this.dialogQueue.push({
                    text: '決して 無理をせず、気をつけて 進むが良い！'
                });
            } else if (npc.reqFlag) {
                if (this.flags[npc.reqFlag]) {
                    this.dialogQueue = (npc.passDialog || npc.dialog).map(t => ({ text: t }));
                } else {
                    this.dialogQueue = npc.dialog.map(t => ({ text: t }));
                }
            } else {
                this.dialogQueue = npc.dialog.map(t => ({ text: t }));
            }

            this.advanceDialog();
            return;
        }

        // 宝箱チェック
        const checkPosList = [
            { x: targetX, y: targetY },
            { x: this.player.x, y: this.player.y }
        ];

        for (const pos of checkPosList) {
            if (pos.x >= 0 && pos.x < this.currentMap.width && pos.y >= 0 && pos.y < this.currentMap.height) {
                const tile = this.currentMap.data[pos.y][pos.x];
                if (tile === TILE.CHEST) {
                    audio.playLevelUp();
                    this.currentMap.data[pos.y][pos.x] = TILE.CHEST_OPEN;
                    this.openedChests.push({ mapId: this.currentMap.id, x: pos.x, y: pos.y });

                    const chestData = (this.currentMap.chests || []).find(c => c.x === pos.x && c.y === pos.y);
                    this.state = 'TALK';
                    this.talkingNpc = { name: 'たからばこ' };

                    if (chestData) {
                        if (chestData.weapon) {
                            this.player.equipment.weapon = chestData.weapon;
                        }
                        if (chestData.shield) {
                            this.player.equipment.shield = chestData.shield;
                        }
                        if (chestData.item) {
                            this.player.items[chestData.item] = (this.player.items[chestData.item] || 0) + (chestData.count || 1);
                        }
                        if (chestData.gold) {
                            this.player.gold += chestData.gold;
                        }
                        this.dialogQueue = [{ text: chestData.msg }];
                    } else {
                        this.player.items['やくそう'] = (this.player.items['やくそう'] || 0) + 1;
                        this.dialogQueue = [{ text: 'たからばこを あけた！ やくそうを てにいれた！' }];
                    }

                    this.advanceDialog();
                    return;
                } else if (tile === TILE.CHEST_OPEN) {
                    audio.playCancel();
                    this.state = 'TALK';
                    this.talkingNpc = { name: 'たからばこ' };
                    this.dialogQueue = [{ text: 'たからばこは からっぽだ！' }];
                    this.advanceDialog();
                    return;
                }
            }
        }
    }

    // ショップを開く
    openShop(npc) {
        this.state = 'SHOP';
        this.shopNpc = npc;
        this.shopItems = [...(npc.shopItems || []), 'やめる'];
        this.shopIndex = 0;
        audio.playSelect();
    }

    // ショップで商品を選択
    selectShopItem() {
        const selected = this.shopItems[this.shopIndex];
        if (selected === 'やめる' || !selected) {
            this.closeShop();
            return;
        }

        // 武器購入
        if (WEAPONS[selected]) {
            const w = WEAPONS[selected];
            if (this.player.equipment.weapon === selected) {
                audio.playCancel();
                this.showShopMessage(`【${w.name}】は すでに装備しています！`);
            } else if (this.player.gold >= w.price) {
                audio.playLevelUp();
                this.player.gold -= w.price;
                this.player.equipment.weapon = selected;
                this.showShopMessage(`【${w.name}】(${w.price}G)を 買い、さっそく装備した！(攻撃力+${w.attack})`);
            } else {
                audio.playCancel();
                this.showShopMessage(`【${w.name}】は ${w.price}G です。ゴールドが足りません！`);
            }
        // 盾購入
        } else if (SHIELDS[selected]) {
            const s = SHIELDS[selected];
            if (this.player.equipment.shield === selected) {
                audio.playCancel();
                this.showShopMessage(`【${s.name}】は すでに装備しています！`);
            } else if (this.player.gold >= s.price) {
                audio.playLevelUp();
                this.player.gold -= s.price;
                this.player.equipment.shield = selected;
                this.showShopMessage(`【${s.name}】(${s.price}G)を 買い、さっそく装備した！(防御力+${s.defense})`);
            } else {
                audio.playCancel();
                this.showShopMessage(`【${s.name}】は ${s.price}G です。ゴールドが足りません！`);
            }
        // 消費アイテム購入
        } else if (ITEMS[selected]) {
            const it = ITEMS[selected];
            if (this.player.gold >= it.price) {
                audio.playLevelUp();
                this.player.gold -= it.price;
                this.player.items[selected] = (this.player.items[selected] || 0) + 1;
                this.showShopMessage(`【${it.name}】(${it.price}G)を 買った！ (所持: ${this.player.items[selected]}こ)`);
            } else {
                audio.playCancel();
                this.showShopMessage(`【${it.name}】は ${it.price}G です。ゴールドが足りません！`);
            }
        }
    }

    showShopMessage(msg) {
        this.state = 'TALK';
        this.talkingNpc = this.shopNpc;
        this.dialogQueue = [{ text: msg }];
        this.advanceDialog();
    }

    closeShop() {
        this.state = 'EXPLORE';
        this.shopNpc = null;
        this.shopItems = [];
    }

    advanceDialog() {
        if (this.dialogTypingTimer) {
            clearInterval(this.dialogTypingTimer);
            this.dialogTypingTimer = null;
            this.currentDialog = this.fullDialog;
            return;
        }

        if (this.dialogQueue.length > 0) {
            const next = this.dialogQueue.shift();
            this.lastDialogItem = next;
            this.fullDialog = typeof next === 'string' ? next : next.text;
            this.currentDialog = '';
            let charIndex = 0;

            if (next.action) {
                next.action();
            }

            this.dialogTypingTimer = setInterval(() => {
                if (charIndex < this.fullDialog.length) {
                    const char = this.fullDialog[charIndex];
                    this.currentDialog += char;
                    charIndex++;
                    if (char !== ' ' && char !== '　' && char !== '…' && char !== '！' && char !== '？') {
                        audio.playTextChar();
                    }
                } else {
                    clearInterval(this.dialogTypingTimer);
                    this.dialogTypingTimer = null;
                }
            }, 30);
        } else {
            this.state = 'EXPLORE';
            this.currentDialog = '';
            this.fullDialog = '';
            if (this.dialogTypingTimer) {
                clearInterval(this.dialogTypingTimer);
                this.dialogTypingTimer = null;
            }
            if (this.lastDialogItem && this.lastDialogItem.isOpening) {
                audio.playBGM('castle');
            } else if (this.talkingNpc && this.talkingNpc.isInn) {
                audio.playBGM(this.currentMap.bgm);
            }
            this.talkingNpc = null;
            this.lastDialogItem = null;
        }
    }

    // 移動処理
    updateMovement(timestamp) {
        if (this.state !== 'EXPLORE') return;
        if (timestamp - this.lastMoveTime < this.moveCooldown) return;

        let dx = 0;
        let dy = 0;
        let newDir = this.player.dir;

        if (this.keys['ArrowUp'] || this.keys['w'] || this.keys['W']) {
            dy = -1;
            newDir = 'up';
        } else if (this.keys['ArrowDown'] || this.keys['s'] || this.keys['S']) {
            dy = 1;
            newDir = 'down';
        } else if (this.keys['ArrowLeft'] || this.keys['a'] || this.keys['A']) {
            dx = -1;
            newDir = 'left';
        } else if (this.keys['ArrowRight'] || this.keys['d'] || this.keys['D']) {
            dx = 1;
            newDir = 'right';
        }

        if (dx !== 0 || dy !== 0) {
            this.player.dir = newDir;
            const nextX = this.player.x + dx;
            const nextY = this.player.y + dy;

            if (this.isWalkable(nextX, nextY)) {
                this.player.x = nextX;
                this.player.y = nextY;
                this.player.walkFrame = 1 - this.player.walkFrame;
                this.player.stepCount++;
                this.lastMoveTime = timestamp;

                if (this.currentMap.data[nextY][nextX] === TILE.DOOR) {
                    audio.playDoor();
                }

                this.checkPortals();

                if (this.currentMap.encounters && this.currentMap.encounters.length > 0) {
                    this.checkRandomEncounter();
                }
            } else {
                this.lastMoveTime = timestamp;
            }
        }
    }

    isWalkable(x, y) {
        if (x < 0 || x >= this.currentMap.width || y < 0 || y >= this.currentMap.height) return false;
        const tileType = this.currentMap.data[y][x];
        if (!PASSABLE[tileType]) return false;

        // アクティブなNPCがいるマスは通行不可
        if (this.currentMap.npcs.some(n => n.x === x && n.y === y && this.isNpcActive(n))) return false;

        return true;
    }

    checkPortals() {
        const portal = this.currentMap.portals.find(p => p.x === this.player.x && p.y === this.player.y);
        if (portal) {
            if (portal.reqFlag && !this.flags[portal.reqFlag]) {
                return;
            }

            audio.playStairs();
            this.currentMap = MAPS[portal.targetMap];
            this.player.x = portal.targetX;
            this.player.y = portal.targetY;
            audio.playBGM(this.currentMap.bgm);
            this.triggerMapTransition(this.currentMap.name);
        }
    }

    checkRandomEncounter() {
        if (this.noEncounter) return;
        if (this.safeSteps > 0) {
            this.safeSteps--;
            return;
        }

        // エンカウント率 5.5% (約18歩に1回)
        if (Math.random() < 0.055) {
            this.safeSteps = 5;
            const table = this.currentMap.encounters;
            const roll = Math.random() * 100;
            let acc = 0;
            let selectedEnemy = table[0].enemyId;
            for (const entry of table) {
                acc += entry.rate;
                if (roll <= acc) {
                    selectedEnemy = entry.enemyId;
                    break;
                }
            }

            this.state = 'BATTLE';
            this.battle.startBattle(selectedEnemy);
        }
    }

    respawnAtCastle() {
        this.currentMap = MAPS.castle;
        this.player.x = 10;
        this.player.y = 6;
        this.player.dir = 'up';
        this.triggerMapTransition(this.currentMap.name);
        this.player.hp = this.player.maxHp;
        this.player.mp = this.player.maxMp;
        this.player.gold = Math.floor(this.player.gold / 2);
        this.state = 'TALK';
        this.talkingNpc = this.currentMap.npcs.find(n => n.id === 'king') || { name: '王様' };
        this.dialogQueue = [
            { text: '死んでしまうとは なにごとじゃ！' },
            { text: 'そなたにもう一度 チャンスを与えよう。' },
            { text: 'さあ 行くのじゃ、勇者よ！' }
        ];
        audio.playBGM('castle');
        this.advanceDialog();
    }

    triggerEnding() {
        this.state = 'ENDING';
        audio.playBGM('ending');
    }

    // --- メイン描画ルーチン ---
    render() {
        this.ctx.fillStyle = '#000000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.state === 'TITLE') {
            this.renderTitle();
            return;
        }

        if (this.state === 'ENDING') {
            this.renderEnding();
            return;
        }

        if (this.state === 'BATTLE') {
            this.renderBattle();
            return;
        }

        this.renderMap();
        this.renderStatusWindow();

        if (this.state === 'TALK') {
            this.renderDialogWindow();
        }

        if (this.state === 'SHOP') {
            this.renderShopWindow();
        }

        if (this.innFade > 0) {
            this.ctx.fillStyle = `rgba(0, 0, 0, ${this.innFade})`;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // マップ切替時の滑らかなフェードイン演出
        if (this.mapFade > 0) {
            this.ctx.fillStyle = `rgba(0, 0, 0, ${this.mapFade.toFixed(2)})`;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.mapFade = Math.max(0, this.mapFade - 0.065);
        }

        // セーブ等の通知メッセージ表示 (画面上部中央)
        const hasSaveNotif = this.saveNotification && Date.now() < this.saveNotification.time;
        if (hasSaveNotif) {
            const nw = 360;
            const nh = 46;
            const nx = (this.canvas.width - nw) / 2;
            gfx.drawWindow(this.ctx, nx, 18, nw, nh);
            this.ctx.fillStyle = '#ffcc00';
            this.ctx.font = 'bold 14px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(this.saveNotification.text, this.canvas.width / 2, 46);
        }

        // エリア名リボンバナー表示（探索中のみ画面下部中央にDQ11S風表示）
        if (!hasSaveNotif && this.areaBanner && this.state === 'EXPLORE') {
            this.renderAreaBanner();
        }
    }

    renderAreaBanner() {
        const elapsed = Date.now() - this.areaBanner.startTime;
        const duration = this.areaBanner.duration;
        if (elapsed >= duration) {
            this.areaBanner = null;
            return;
        }

        let alpha = 1;
        if (elapsed < 380) {
            alpha = elapsed / 380;
        } else if (elapsed > duration - 650) {
            alpha = (duration - elapsed) / 650;
        }

        const bw = 290;
        const bh = 36;
        const bx = (this.canvas.width - bw) / 2;
        const by = this.canvas.height - 62;

        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

        const bgGrad = this.ctx.createLinearGradient(bx, by, bx + bw, by);
        bgGrad.addColorStop(0, 'rgba(18, 12, 8, 0)');
        bgGrad.addColorStop(0.14, 'rgba(22, 14, 10, 0.90)');
        bgGrad.addColorStop(0.86, 'rgba(22, 14, 10, 0.90)');
        bgGrad.addColorStop(1, 'rgba(18, 12, 8, 0)');
        this.ctx.fillStyle = bgGrad;
        this.ctx.fillRect(bx, by, bw, bh);

        const goldGrad = this.ctx.createLinearGradient(bx, by, bx + bw, by);
        goldGrad.addColorStop(0, 'rgba(218, 178, 92, 0)');
        goldGrad.addColorStop(0.14, 'rgba(235, 198, 112, 0.95)');
        goldGrad.addColorStop(0.86, 'rgba(235, 198, 112, 0.95)');
        goldGrad.addColorStop(1, 'rgba(218, 178, 92, 0)');
        this.ctx.fillStyle = goldGrad;
        this.ctx.fillRect(bx, by, bw, 2);
        this.ctx.fillRect(bx, by + bh - 2, bw, 2);

        this.ctx.fillStyle = '#f0cc75';
        this.ctx.font = 'bold 13px serif';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('◆', bx + 44, by + 23);
        this.ctx.fillText('◆', bx + bw - 44, by + 23);

        this.ctx.fillStyle = '#fff6df';
        this.ctx.font = 'bold 15px monospace';
        this.ctx.fillText(this.areaBanner.name, this.canvas.width / 2, by + 23);
        this.ctx.restore();
    }

    renderTitle() {
        gfx.drawWindow(this.ctx, 20, 30, this.canvas.width - 40, this.canvas.height - 60);

        this.ctx.fillStyle = '#ffcc00';
        this.ctx.font = 'bold 26px monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('DRAGON QUEST I', this.canvas.width / 2, 130);

        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = '16px monospace';
        this.ctx.fillText('〜 レトロRPG 完全版 v2.0 〜', this.canvas.width / 2, 175);

        const time = Date.now() / 1000;
        const bounceCycle = (time * 3.8) % Math.PI;
        const jumpHeight = Math.sin(bounceCycle) * 24;

        gfx.drawMonster(this.ctx, 'slime', this.canvas.width / 2 - 45, 230 - jumpHeight, 90);

        const saveData = this.loadSaveData();
        if (saveData && saveData.player) {
            // セーブデータ選択ウィンドウ
            gfx.drawWindow(this.ctx, 95, 380, 290, 110);
            this.ctx.font = 'bold 16px monospace';
            this.ctx.textAlign = 'left';
            this.ctx.fillStyle = '#ffffff';
            this.ctx.fillText('ぼうけんをつづける', 150, 422);
            this.ctx.fillText('さいしょからはじめる', 150, 464);

            // カーソル
            const cursorY = (this.titleMenuIndex === 0) ? 422 : 464;
            this.ctx.fillStyle = '#ffcc00';
            this.ctx.fillText('▶', 122, cursorY);

            // セーブサマリー情報
            this.ctx.fillStyle = '#ffea78';
            this.ctx.font = '13px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(`【冒険の書】 LV ${saveData.player.level} / ${saveData.player.gold} G`, this.canvas.width / 2, 515);

            this.ctx.fillStyle = '#8888aa';
            this.ctx.font = '12px monospace';
            this.ctx.fillText('↑↓で選択 して Aボタン または 画面タップ', this.canvas.width / 2, 545);
        } else {
            const blink = Math.floor(Date.now() / 400) % 2 === 0;
            if (blink) {
                this.ctx.fillStyle = '#00ffcc';
                this.ctx.font = 'bold 18px monospace';
                this.ctx.fillText('PRESS A / START', this.canvas.width / 2, 430);
            }

            this.ctx.fillStyle = '#8888aa';
            this.ctx.font = '13px monospace';
            this.ctx.fillText('画面タップ または Aボタンで冒険開始', this.canvas.width / 2, 470);
        }
    }

    renderEnding() {
        gfx.drawWindow(this.ctx, 20, 30, this.canvas.width - 40, this.canvas.height - 60);

        this.ctx.fillStyle = '#ffcc00';
        this.ctx.font = 'bold 24px monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('👑 THE END 👑', this.canvas.width / 2, 110);

        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 16px monospace';
        this.ctx.fillText('世界に真の平和が戻った！', this.canvas.width / 2, 160);

        this.ctx.font = '14px monospace';
        this.ctx.fillText('小ボス「ドラゴン」を倒し【銀の鍵】を得て、', this.canvas.width / 2, 210);
        this.ctx.fillText('中ボス「ゴーレム」を倒し【虹のしずく】を架け、', this.canvas.width / 2, 240);
        this.ctx.fillText('大ボス【真・竜王】を見事討伐した勇者よ！', this.canvas.width / 2, 270);
        this.ctx.fillText('あなたの伝説は 永遠に語り継がれるだろう！', this.canvas.width / 2, 300);

        gfx.drawMonster(this.ctx, 'dragon_boss', this.canvas.width / 2 - 60, 340, 120);

        const blink = Math.floor(Date.now() / 400) % 2 === 0;
        if (blink) {
            this.ctx.fillStyle = '#00ffcc';
            this.ctx.font = 'bold 16px monospace';
            this.ctx.fillText('画面タップで タイトルへ戻る', this.canvas.width / 2, 530);
        }
    }

    renderMap() {
        const tw = gfx.tileSize;
        const now = Date.now();

        // HD16対象エリア（マイラの町など）は多層レイヤー本格ドット絵エンジンで描画
        if (typeof hd16 !== 'undefined' && hd16.hasScene(this.currentMap.id)) {
            if (hd16.renderScene(this, this.ctx, now)) {
                return;
            }
        }

        const centerX = Math.floor(this.canvas.width / 2 - tw / 2);
        const centerY = Math.floor(this.canvas.height / 2 - tw / 2);

        // 滑らかなカメラ追従補間（SFC RPG風スムーススクロール）
        const dx = this.player.x - this.camera.x;
        const dy = this.player.y - this.camera.y;
        const isMoving = Math.abs(dx) + Math.abs(dy) > 0.03;
        if (Math.abs(dx) < 0.01) this.camera.x = this.player.x;
        else this.camera.x += dx * 0.34;
        if (Math.abs(dy) < 0.01) this.camera.y = this.player.y;
        else this.camera.y += dy * 0.34;

        const offsetX = Math.round(centerX - this.camera.x * tw);
        const offsetY = Math.round(centerY - this.camera.y * tw);
        const mapData = this.currentMap.data;
        const mapH = this.currentMap.height;
        const mapW = this.currentMap.width;

        // タイル描画（オートタイル境界・立体落ち影・アニメーション対応）
        const glowTiles = [];
        for (let y = 0; y < mapH; y++) {
            for (let x = 0; x < mapW; x++) {
                const screenX = offsetX + x * tw;
                const screenY = offsetY + y * tw;
                if (screenX >= -tw && screenX <= this.canvas.width && screenY >= -tw && screenY <= this.canvas.height) {
                    const tileType = mapData[y][x];
                    const neighbors = {
                        up: y > 0 ? mapData[y - 1][x] : null,
                        down: y < mapH - 1 ? mapData[y + 1][x] : null,
                        left: x > 0 ? mapData[y][x - 1] : null,
                        right: x < mapW - 1 ? mapData[y][x + 1] : null
                    };
                    gfx.drawTile(this.ctx, tileType, screenX, screenY, this.currentMap.id, neighbors, now);
                    if (tileType === TILE.TORCH || tileType === TILE.LAMP) {
                        glowTiles.push({ tileType, screenX, screenY });
                    }
                }
            }
        }

        // NPC描画 (撃破済みボスは非表示、足元に接地シャドウ＋頭上アイコン)
        const npcFrame = Math.floor(now / 450) % 2;
        const indicators = [];
        for (const npc of this.currentMap.npcs) {
            if (!this.isNpcActive(npc)) continue;
            const screenX = offsetX + npc.x * tw;
            const screenY = offsetY + npc.y * tw;
            if (screenX >= -tw && screenX <= this.canvas.width && screenY >= -tw && screenY <= this.canvas.height) {
                gfx.drawCharacterShadow(this.ctx, screenX, screenY);
                gfx.drawCharacter(this.ctx, npc.sprite, 'down', npcFrame, screenX, screenY);

                const dist = Math.abs(npc.x - this.player.x) + Math.abs(npc.y - this.player.y);
                const isNear = dist <= 1;
                let icon = null;
                if (npc.isInn) icon = '💤';
                else if (npc.isShop) icon = '💰';
                else if (npc.isBoss) icon = '⚔️';
                else if (npc.id === 'king') icon = '👑';
                else if (isNear) icon = '💬';

                if (icon) {
                    indicators.push({ screenX, screenY, icon, isNear });
                }
            }
        }

        // プレイヤー描画（接地シャドウ付き・滑らかな水平移動）
        gfx.drawCharacterShadow(this.ctx, centerX, centerY);
        gfx.drawCharacter(this.ctx, 'hero', this.player.dir, this.player.walkFrame, centerX, centerY);

        // かがり火・街灯のローカル光源グロー（複数タイルに柔らかく光を広げる）
        for (const g of glowTiles) {
            gfx.drawTileGlow(this.ctx, g.tileType, g.screenX, g.screenY, this.currentMap.id, now);
        }

        // HD-2D風 環境ライティング＆パーティクル演出（UIウィンドウの下レイヤー）
        gfx.drawMapAtmosphere(
            this.ctx,
            this.currentMap.id,
            this.canvas.width,
            this.canvas.height,
            centerX + tw / 2,
            centerY + tw / 2,
            now
        );

        // NPC頭上吹き出し（ライティングの上からくっきり表示、会話・ショップ中は非表示）
        if (this.state === 'EXPLORE') {
            for (const ind of indicators) {
                gfx.drawNpcIndicator(this.ctx, ind.screenX, ind.screenY, ind.icon, ind.isNear, now);
            }
        }
    }

    // ステータス画面 (攻撃力・防御力の合計値と補正値＋HP/MPゲージを明示)
    renderStatusWindow() {
        const w = 162;
        const h = 156;
        gfx.drawWindow(this.ctx, 10, 10, w, h);

        const wAtk = (typeof WEAPONS !== 'undefined' && WEAPONS[this.player.equipment?.weapon]) ? WEAPONS[this.player.equipment.weapon].attack : 0;
        const totalAtk = this.player.attack + wAtk;
        const sDef = (typeof SHIELDS !== 'undefined' && SHIELDS[this.player.equipment?.shield]) ? SHIELDS[this.player.equipment.shield].defense : 0;
        const totalDef = this.player.defense + sDef;

        const hpRatio = this.player.maxHp > 0 ? Math.max(0, Math.min(1, this.player.hp / this.player.maxHp)) : 0;
        const mpRatio = this.player.maxMp > 0 ? Math.max(0, Math.min(1, this.player.mp / this.player.maxMp)) : 0;
        const hpColor = hpRatio <= 0.25 ? '#ef4444' : (hpRatio <= 0.5 ? '#f59e0b' : '#22c55e');

        this.ctx.fillStyle = '#fff6df';
        this.ctx.font = 'bold 13px monospace';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(`LV : ${this.player.level}`, 20, 30);

        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillText(`HP : ${this.player.hp}/${this.player.maxHp}`, 20, 49);
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        this.ctx.fillRect(20, 54, 138, 5);
        this.ctx.fillStyle = hpColor;
        this.ctx.fillRect(20, 54, Math.round(138 * hpRatio), 5);

        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillText(`MP : ${this.player.mp}/${this.player.maxMp}`, 20, 75);
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        this.ctx.fillRect(20, 80, 138, 5);
        this.ctx.fillStyle = '#38bdf8';
        this.ctx.fillRect(20, 80, Math.round(138 * mpRatio), 5);

        this.ctx.fillStyle = '#e2e8f0';
        this.ctx.fillText(`攻 : ${totalAtk} (${this.player.attack}+${wAtk})`, 20, 104);
        this.ctx.fillText(`守 : ${totalDef} (${this.player.defense}+${sDef})`, 20, 123);
        this.ctx.fillStyle = '#ffd166';
        this.ctx.fillText(`G  : ${this.player.gold} G`, 20, 144);
    }

    // ショップ購入ウィンドウ
    renderShopWindow() {
        const w = this.canvas.width - 24;
        const h = 190;
        const x = 12;
        const y = this.canvas.height - h - 14;
        gfx.drawWindow(this.ctx, x, y, w, h);

        this.ctx.fillStyle = '#ffcc00';
        this.ctx.font = 'bold 15px monospace';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(`【${this.shopNpc?.name || '商人'}】(所持金: ${this.player.gold}G)`, x + 16, y + 26);

        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 14px monospace';

        this.shopItems.forEach((itemName, idx) => {
            let label = itemName;
            if (WEAPONS[itemName]) {
                const w = WEAPONS[itemName];
                const equipped = this.player.equipment.weapon === itemName ? ' (装備中)' : '';
                label = `${w.name} (${w.price}G 攻+${w.attack})${equipped}`;
            } else if (SHIELDS[itemName]) {
                const s = SHIELDS[itemName];
                const equipped = this.player.equipment.shield === itemName ? ' (装備中)' : '';
                label = `${s.name} (${s.price}G 守+${s.defense})${equipped}`;
            } else if (ITEMS[itemName]) {
                const it = ITEMS[itemName];
                const count = this.player.items[itemName] || 0;
                label = `${it.name} (${it.price}G) [所持:${count}]`;
            }

            const itemY = y + 56 + idx * 28;
            this.ctx.fillText(label, x + 38, itemY);

            if (idx === this.shopIndex) {
                this.ctx.fillStyle = '#00ffcc';
                this.ctx.fillText('▶', x + 18, itemY);
                this.ctx.fillStyle = '#ffffff';
            }
        });
    }

    renderDialogWindow() {
        const w = this.canvas.width - 24;
        const h = 124;
        const x = 12;
        const y = this.canvas.height - h - 14;
        gfx.drawWindow(this.ctx, x, y, w, h);

        this.ctx.fillStyle = '#ffcc00';
        this.ctx.font = 'bold 15px monospace';
        this.ctx.textAlign = 'left';
        if (this.talkingNpc) {
            this.ctx.fillText(`【${this.talkingNpc.name}】`, x + 16, y + 26);
        }

        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = '15px monospace';

        const maxWidth = w - 40;
        const text = this.currentDialog || '';
        const lines = [];
        let currentLine = '';

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const testLine = currentLine + char;
            const metrics = this.ctx.measureText(testLine);
            if (metrics.width > maxWidth && currentLine.length > 0) {
                lines.push(currentLine);
                currentLine = char;
            } else {
                currentLine = testLine;
            }
        }
        if (currentLine.length > 0) {
            lines.push(currentLine);
        }

        const startY = y + 52;
        const lineHeight = 24;
        lines.forEach((line, idx) => {
            this.ctx.fillText(line, x + 16, startY + idx * lineHeight);
        });

        const blink = Math.floor(Date.now() / 300) % 2 === 0;
        if (blink) {
            this.ctx.fillStyle = '#00ffcc';
            this.ctx.fillText('▼', x + w - 24, y + h - 16);
        }
    }

    renderBattle() {
        const b = this.battle;
        const now = Date.now();
        this.ctx.fillStyle = '#000000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 画面シェイク適用
        this.ctx.save();
        const shake = b.vfx ? b.vfx.getScreenShake(now) : { x: 0, y: 0 };
        if (shake.x || shake.y) {
            this.ctx.translate(shake.x, shake.y);
        }

        // 戦闘フィールド背景描画 (マップごとの専用背景)
        const currentMapId = this.currentMap ? this.currentMap.id : 'field';
        gfx.drawBattleBackground(this.ctx, currentMapId, this.canvas.width, this.canvas.height);

        // 大技・呪文時の背景暗転レイヤー
        if (b.vfx) {
            b.vfx.renderDim(this.ctx, this.canvas.width, this.canvas.height);
        }

        if (b.flashScreen) {
            this.ctx.fillStyle = b.flashColor;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        }

        // 1. モンスター描画（敵胴体アンカー自動追従・呼吸・突進・白飛び・撃破分解対応）
        const showEnemy = b.enemy && (
            b.enemyHp > 0 ||
            b.enemyDefeatPending ||
            (b.vfx && (b.vfx.isDissolving() || now < b.vfx.enemy.hitFlashUntil || now < b.vfx.enemy.shakeUntil))
        );
        if (showEnemy) {
            const monsterSizes = {
                slime:           { size: 90,  x: 245, y: 220 },
                slime_red:       { size: 95,  x: 242, y: 215 },
                dracky:          { size: 240, x: 200, y: 140 },
                dracky_mage:     { size: 240, x: 200, y: 140 },
                skeleton:        { size: 140, x: 230, y: 110 },
                skeleton_knight: { size: 150, x: 225, y: 105 },
                shadow_knight:   { size: 150, x: 225, y: 105 },
                wizard:          { size: 180, x: 215, y: 100 },
                warlock:         { size: 190, x: 210, y: 95 },
                golem:           { size: 300, x: 165, y: 90 },
                goldman:         { size: 300, x: 165, y: 90 },
                dragon:          { size: 320, x: 155, y: 80 },
                dragon_red:      { size: 330, x: 150, y: 75 },
                dragon_boss:     { size: 350, x: 140, y: 65 }
            };
            const cfg = monsterSizes[b.enemy.id] || { size: 160, x: 220, y: 120 };
            const baseSprite = b.enemy.sprite || b.enemy.id;
            const monImg = gfx.loadMonsterImage(baseSprite) || gfx.loadMonsterImage(b.enemy.id);
            const aspect = (monImg && monImg.complete && monImg.naturalWidth > 0)
                ? (monImg.naturalHeight / monImg.naturalWidth)
                : 1;
            const baseW = cfg.size;
            const baseH = cfg.size * aspect;
            const isDracky = b.enemy.id.startsWith('dracky');
            const footY = isDracky ? 300 : (cfg.y + baseH - 6);

            if (b.vfx) {
                b.vfx.setEnemyAnchor(
                    cfg.x + baseW * 0.5,
                    cfg.y + baseH * 0.54,
                    footY,
                    Math.max(baseW, baseH) * 0.52
                );
            }

            const tf = b.vfx
                ? b.vfx.getEnemyTransform(now)
                : { scaleX: 1, scaleY: 1, offsetX: 0, offsetY: 0, isWhite: false, dissolve: 0 };

            // モンスター足元シャドウ (接地感・浮遊感・突進/消滅連動)
            this.ctx.save();
            this.ctx.fillStyle = `rgba(0, 0, 0, ${(0.40 * (1 - tf.dissolve)).toFixed(3)})`;
            this.ctx.beginPath();
            const shadowX = cfg.x + baseW / 2 + tf.offsetX;
            const shadowRadiusX = (isDracky ? 48 : (baseW * 0.36)) * tf.scaleX;
            const shadowRadiusY = isDracky ? 10 : (baseW * 0.1);
            this.ctx.ellipse(shadowX, footY, Math.max(4, shadowRadiusX), shadowRadiusY, 0, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();

            gfx.drawMonster(this.ctx, b.enemy.id, cfg.x, cfg.y, cfg.size, {
                scaleX: tf.scaleX,
                scaleY: tf.scaleY,
                offsetX: tf.offsetX,
                offsetY: tf.offsetY,
                isWhite: tf.isWhite,
                dissolve: tf.dissolve,
                vfx: b.vfx
            });
        }

        // 2. ステータスウィンドウ (左上・HP/MPカラーバー＋回復時の数値発光演出付き)
        gfx.drawWindow(this.ctx, 16, 16, 152, 146);
        const herbs = this.player.items['やくそう'] || this.player.herbs || 0;
        const mpPots = this.player.items['まほうのせいすい'] || 0;
        const stDisp = b.vfx
            ? b.vfx.getStatusDisplay(this.player, now)
            : { displayHp: this.player.hp, hpGlow: 0, displayMp: this.player.mp, mpGlow: 0 };
        const hpRatio = this.player.maxHp > 0 ? Math.max(0, Math.min(1, stDisp.displayHp / this.player.maxHp)) : 0;
        const mpRatio = this.player.maxMp > 0 ? Math.max(0, Math.min(1, stDisp.displayMp / this.player.maxMp)) : 0;
        const hpColor = hpRatio <= 0.25 ? '#ef4444' : (hpRatio <= 0.5 ? '#f59e0b' : '#22c55e');

        this.ctx.fillStyle = '#fff6df';
        this.ctx.font = 'bold 13px monospace';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(`${this.player.name}  LV${this.player.level}`, 26, 38);

        // HP数値テキスト（回復時のみエメラルド〜白に上品発光）
        this.ctx.save();
        if (stDisp.hpGlow > 0.01) {
            this.ctx.shadowColor = '#4ade80';
            this.ctx.shadowBlur = 14 * stDisp.hpGlow;
            this.ctx.fillStyle = stDisp.hpGlow > 0.55 ? '#dcfce7' : '#86efac';
        } else {
            this.ctx.fillStyle = '#ffffff';
        }
        this.ctx.fillText(`HP : ${stDisp.displayHp}/${this.player.maxHp}`, 26, 59);
        this.ctx.restore();

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        this.ctx.fillRect(26, 64, 130, 5);
        this.ctx.save();
        if (stDisp.hpGlow > 0.01) {
            this.ctx.shadowColor = '#4ade80';
            this.ctx.shadowBlur = 10 * stDisp.hpGlow;
        }
        this.ctx.fillStyle = hpColor;
        this.ctx.fillRect(26, 64, Math.round(130 * hpRatio), 5);
        if (stDisp.hpGlow > 0.01) {
            this.ctx.fillStyle = `rgba(220, 252, 231, ${(stDisp.hpGlow * 0.65).toFixed(3)})`;
            this.ctx.fillRect(26, 64, Math.round(130 * hpRatio), 5);
        }
        this.ctx.restore();

        // MP数値テキスト（MP回復時のみシアン〜白に発光）
        this.ctx.save();
        if (stDisp.mpGlow > 0.01) {
            this.ctx.shadowColor = '#38bdf8';
            this.ctx.shadowBlur = 14 * stDisp.mpGlow;
            this.ctx.fillStyle = stDisp.mpGlow > 0.55 ? '#e0f2fe' : '#7dd3fc';
        } else {
            this.ctx.fillStyle = '#ffffff';
        }
        this.ctx.fillText(`MP : ${stDisp.displayMp}/${this.player.maxMp}`, 26, 86);
        this.ctx.restore();

        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        this.ctx.fillRect(26, 91, 130, 5);
        this.ctx.save();
        if (stDisp.mpGlow > 0.01) {
            this.ctx.shadowColor = '#38bdf8';
            this.ctx.shadowBlur = 10 * stDisp.mpGlow;
        }
        this.ctx.fillStyle = '#38bdf8';
        this.ctx.fillRect(26, 91, Math.round(130 * mpRatio), 5);
        if (stDisp.mpGlow > 0.01) {
            this.ctx.fillStyle = `rgba(224, 242, 254, ${(stDisp.mpGlow * 0.65).toFixed(3)})`;
            this.ctx.fillRect(26, 91, Math.round(130 * mpRatio), 5);
        }
        this.ctx.restore();

        this.ctx.fillStyle = '#e2e8f0';
        this.ctx.fillText(`草:${herbs} 水:${mpPots}`, 26, 118);
        this.ctx.fillStyle = '#ffd166';
        this.ctx.fillText(`G  : ${this.player.gold} G`, 26, 140);

        // 3. コマンドウィンドウ (左側・縦一列配置)
        gfx.drawWindow(this.ctx, 16, 170, 130, 145);
        const commands = [
            { label: 'たたかう', x: 42, y: 200 },
            { label: 'にげる',   x: 42, y: 232 },
            { label: 'じゅもん', x: 42, y: 264 },
            { label: 'どうぐ',   x: 42, y: 296 }
        ];

        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 14px monospace';
        commands.forEach(cmd => {
            this.ctx.fillText(cmd.label, cmd.x, cmd.y);
        });

        if (b.phase === 'COMMAND') {
            const cur = commands[b.menuIndex];
            this.ctx.fillStyle = '#ffd166';
            this.ctx.fillText('▶', cur.x - 16, cur.y);
        }

        // 呪文選択ウィンドウ
        if (b.phase === 'SPELL_SELECT') {
            gfx.drawWindow(this.ctx, 155, 170, 150, 145);
            this.ctx.font = 'bold 14px monospace';
            this.player.spells.forEach((sp, idx) => {
                this.ctx.fillStyle = '#ffffff';
                this.ctx.fillText(sp, 185, 200 + idx * 24);
            });
            this.ctx.fillStyle = '#ffd166';
            this.ctx.fillText('▶', 170, 200 + b.spellIndex * 24);
        }

        // 4. メッセージウィンドウ (下部)
        const msgH = 130;
        const msgY = this.canvas.height - msgH - 16;
        gfx.drawWindow(this.ctx, 16, msgY, this.canvas.width - 32, msgH);

        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = '15px monospace';
        this.ctx.fillText(b.currentMessage, 32, msgY + 38);

        if (b.currentMessage && !b.sequenceActive && b.phase !== 'COMMAND' && b.phase !== 'SPELL_SELECT') {
            const blink = Math.floor(now / 300) % 2 === 0;
            if (blink) {
                this.ctx.fillStyle = '#00ffcc';
                this.ctx.fillText('▼', this.canvas.width - 40, msgY + msgH - 18);
            }
        }

        // 5. 段階VFX・パーティクル・数値ポップアップ・フラッシュ＆画面端ビネット描画
        if (b.vfx) {
            b.vfx.renderEffects(this.ctx, now);
            b.vfx.renderOverlays(this.ctx, this.canvas.width, this.canvas.height);
        }

        this.ctx.restore();
    }

    gameLoop(timestamp) {
        this.updateMovement(timestamp);
        this.render();
        requestAnimationFrame(this.gameLoop);
    }
}

// ゲーム起動
window.addEventListener('DOMContentLoaded', () => {
    window.game = new Game();
});

// --- 🧪 デバッグ・テスト用グローバル関数 ---
function toggleDebugModal() {
    const modal = document.getElementById('debugModal');
    if (modal) {
        modal.style.display = modal.style.display === 'none' ? 'flex' : 'none';
    }
}

function debugSetChapter(chapter) {
    if (!window.game) return;
    const g = window.game;

    // 戦闘中からのワープ時にも安全に戦闘状態を完全リセット
    if (g.battle) {
        g.battle.clearTimers();
        if (g.battle.vfx) g.battle.vfx.reset();
        g.battle.enemyDefeatPending = false;
        g.battle.sequenceActive = false;
        g.battle.active = false;
        g.battle.phase = 'START';
        g.battle.messageQueue = [];
        g.battle.currentMessage = '';
        g.battle.fullTextMessage = '';
        g.battle.currentMessageItem = null;
    }
    
    if (chapter === 1) {
        const lv1 = LEVEL_TABLE.find(l => l.level === 1) || LEVEL_TABLE[0];
        g.player.level = 1;
        g.player.exp = 0;
        g.player.hp = lv1.maxHp; g.player.maxHp = lv1.maxHp;
        g.player.mp = lv1.maxMp; g.player.maxMp = lv1.maxMp;
        g.player.attack = lv1.attack; g.player.defense = lv1.defense; g.player.agility = lv1.agility;
        g.player.gold = 60;
        g.player.equipment = { weapon: 'ひのきのぼう', shield: null };
        g.player.items = { 'やくそう': 2, 'まほうのせいすい': 0, 'せかいじゅのは': 0 };
        g.player.herbs = 2;
        g.player.spells = [...lv1.spells];
        g.flags = { boss1_cleared: false, boss2_cleared: false, boss3_cleared: false };
        g.currentMap = MAPS.castle;
        g.player.x = 10; g.player.y = 6; g.player.dir = 'up';
    } else if (chapter === 2) {
        // 第2章：砂漠（LV5、銅の剣、皮の盾、銀の鍵所持）
        const lv5 = LEVEL_TABLE.find(l => l.level === 5);
        g.player.level = 5;
        g.player.exp = lv5.exp;
        g.player.hp = lv5.maxHp; g.player.maxHp = lv5.maxHp;
        g.player.mp = lv5.maxMp; g.player.maxMp = lv5.maxMp;
        g.player.attack = lv5.attack;
        g.player.defense = lv5.defense;
        g.player.agility = lv5.agility;
        g.player.gold = 500;
        g.player.equipment = { weapon: 'どうのつるぎ', shield: 'かわのたて' };
        g.player.items = { 'やくそう': 5, 'まほうのせいすい': 2, 'せかいじゅのは': 0 };
        g.player.herbs = 5;
        g.player.spells = [...lv5.spells];
        g.flags = { boss1_cleared: true, boss2_cleared: false, boss3_cleared: false };
        g.currentMap = MAPS.field2;
        g.player.x = 8; g.player.y = 10; g.player.dir = 'down';
    } else if (chapter === 3) {
        // 第3章：竜王城（LV8、鋼の剣、鉄の盾、虹の雫所持）
        const lv8 = LEVEL_TABLE.find(l => l.level === 8);
        g.player.level = 8;
        g.player.exp = lv8.exp;
        g.player.hp = lv8.maxHp; g.player.maxHp = lv8.maxHp;
        g.player.mp = lv8.maxMp; g.player.maxMp = lv8.maxMp;
        g.player.attack = lv8.attack;
        g.player.defense = lv8.defense;
        g.player.agility = lv8.agility;
        g.player.gold = 1500;
        g.player.equipment = { weapon: 'はがねのつるぎ', shield: 'てつのたて' };
        g.player.items = { 'やくそう': 9, 'まほうのせいすい': 5, 'せかいじゅのは': 1 };
        g.player.herbs = 9;
        g.player.spells = [...lv8.spells];
        g.flags = { boss1_cleared: true, boss2_cleared: true, boss3_cleared: false };
        g.currentMap = MAPS.dungeon3;
        g.player.x = 7; g.player.y = 12; g.player.dir = 'up';
    }
    
    g.safeSteps = 5;
    g.state = 'EXPLORE';
    audio.playBGM(g.currentMap.bgm);
    g.triggerMapTransition(g.currentMap.name);
    toggleDebugModal();
}

function debugAddGold(amount) {
    if (window.game) {
        window.game.player.gold += amount;
        audio.playLevelUp();
    }
}

function debugFullHeal() {
    if (window.game) {
        const p = window.game.player;
        p.hp = p.maxHp;
        p.mp = p.maxMp;
        audio.playInn();
    }
}

function debugAddItems() {
    if (window.game) {
        const p = window.game.player;
        p.items['やくそう'] = 9;
        p.items['まほうのせいすい'] = 9;
        p.items['せかいじゅのは'] = 1;
        p.herbs = 9;
        audio.playLevelUp();
    }
}

function debugToggleEncounter() {
    if (window.game) {
        window.game.noEncounter = !window.game.noEncounter;
        const btn = document.getElementById('btnEncounterToggle');
        if (btn) {
            btn.textContent = window.game.noEncounter ? '🚫 敵出現: OFF' : '⚔️ 敵出現: ON';
            btn.style.color = window.game.noEncounter ? '#ff4444' : '#ffffff';
        }
    }
}

function quickSave() {
    if (window.game) {
        window.game.quickSave();
    }
}
