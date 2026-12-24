// 本番版 戦闘ビジュアルエフェクト＆モンスターモーションエンジン (v3.1.0)
// テキスト帯なし・敵胴体中心追従・段階的な「間」タイムライン・HP/MP数値発光・赤い衝撃ビネット対応

class BattleVFX {
    constructor() {
        this.whiteCache = {};
        this.timers = [];
        this.anchor = { cx: 290, cy: 268, footY: 308, radius: 52 };
        this.reset();
    }

    clearTimers() {
        if (this.timers && this.timers.length > 0) {
            this.timers.forEach(id => clearTimeout(id));
            this.timers = [];
        }
    }

    later(ms, fn) {
        const id = setTimeout(() => {
            this.timers = this.timers.filter(t => t !== id);
            fn();
        }, ms);
        this.timers.push(id);
        return id;
    }

    reset() {
        this.clearTimers();
        this.effects = [];
        this.particles = [];
        this.popups = [];

        this.shakeUntil = 0;
        this.shakeMag = 0;
        this.dimAlpha = 0;
        this.dimTarget = 0;
        this.dimColor = '8, 12, 24';
        this.flashAlpha = 0;
        this.flashColor = '255, 255, 255';
        this.vignetteAlpha = 0;
        this.vignetteColor = '239, 68, 68';

        // ステータスHP/MP発光＆滑らかな数値カウントアップ
        this.hpGlowStart = 0;
        this.hpGlowDuration = 950;
        this.hpAnim = null;
        this.mpGlowStart = 0;
        this.mpGlowDuration = 900;
        this.mpAnim = null;

        this.enemy = {
            hitFlashUntil: 0,
            hitStopUntil: 0,
            shakeUntil: 0,
            shakeMag: 0,
            squash: 0,
            lungeAnim: null,
            dissolveStart: 0,
            dissolve: 0
        };
    }

    setEnemyAnchor(cx, cy, footY, radius) {
        this.anchor.cx = Math.round(cx);
        this.anchor.cy = Math.round(cy);
        this.anchor.footY = Math.round(footY);
        this.anchor.radius = Math.max(44, Math.round(radius));
    }

    isDissolving() {
        return this.enemy.dissolve > 0 && this.enemy.dissolve < 1;
    }

    getWhiteSilhouette(img, key) {
        if (!img || !img.complete || !img.naturalWidth) return null;
        if (this.whiteCache[key]) return this.whiteCache[key];
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const cctx = c.getContext('2d');
        cctx.drawImage(img, 0, 0);
        cctx.globalCompositeOperation = 'source-in';
        cctx.fillStyle = '#ffffff';
        cctx.fillRect(0, 0, c.width, c.height);
        this.whiteCache[key] = c;
        return c;
    }

    spawnParticles(cx, cy, count, opts) {
        const now = Date.now();
        for (let i = 0; i < count; i++) {
            const ang = opts.angleBase !== undefined
                ? opts.angleBase + (Math.random() - 0.5) * (opts.angleSpread || Math.PI * 2)
                : Math.random() * Math.PI * 2;
            const spd = (opts.speedMin || 1.2) + Math.random() * (opts.speedVar || 4.0);
            this.particles.push({
                x: cx + (Math.random() - 0.5) * (opts.spreadX || 18),
                y: cy + (Math.random() - 0.5) * (opts.spreadY || 18),
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd + (opts.vyBias || 0),
                gravity: opts.gravity ?? 0.12,
                drag: opts.drag ?? 0.95,
                size: (opts.sizeMin || 2) + Math.random() * (opts.sizeVar || 3.5),
                color: opts.colors[i % opts.colors.length],
                shape: opts.shape || 'spark',
                start: now + (opts.delayMax ? Math.random() * opts.delayMax : 0),
                duration: (opts.durMin || 360) + Math.random() * (opts.durVar || 240)
            });
        }
    }

    spawnPopup(text, x, y, style = 'normal') {
        const now = Date.now();
        const styles = {
            normal: { color: '#ffffff', scale: 1.15 },
            crit:   { color: '#fde047', scale: 1.48 },
            damage: { color: '#ff5a5a', scale: 1.22 },
            heal:   { color: '#4ade80', scale: 1.20 }
        };
        const cfg = styles[style] || styles.normal;
        this.popups.push({
            text: String(text),
            x,
            y,
            vy: -4.8,
            color: cfg.color,
            scale: cfg.scale,
            start: now,
            duration: 980
        });
    }

    buildLightningBolt(x1, y1, x2, y2, disp = 44, depth = 4) {
        let cur = [[x1, y1, x2, y2]];
        let d = disp;
        for (let i = 0; i < depth; i++) {
            const next = [];
            for (const [ax, ay, bx, by] of cur) {
                const mx = (ax + bx) / 2 + (Math.random() - 0.5) * d;
                const my = (ay + by) / 2 + (Math.random() - 0.5) * d * 0.35;
                next.push([ax, ay, mx, my], [mx, my, bx, by]);
            }
            cur = next;
            d *= 0.54;
        }
        const branches = [];
        for (let i = 2; i < cur.length - 2; i += 4) {
            const [bx, by] = cur[i];
            const dir = Math.random() < 0.5 ? -1 : 1;
            const ex = bx + dir * (24 + Math.random() * 34);
            const ey = by + 22 + Math.random() * 34;
            branches.push([bx, by, (bx + ex) / 2 + dir * 8, (by + ey) / 2, ex, ey]);
        }
        return { main: cur, branches };
    }

    triggerEnemyHit(damage, isCrit = false, isLethal = false) {
        const now = Date.now();
        const a = this.anchor;
        this.enemy.hitFlashUntil = now + (isLethal ? 240 : (isCrit ? 190 : 120));
        this.enemy.hitStopUntil = now + (isLethal ? 140 : (isCrit ? 95 : 48));
        this.enemy.shakeUntil = now + (isLethal ? 420 : (isCrit ? 380 : 250));
        this.enemy.shakeMag = isCrit ? 13 : 8;
        this.enemy.squash = isCrit ? 1.05 : 0.65;
        if (isCrit) {
            this.shakeUntil = now + 340;
            this.shakeMag = 9;
            this.flashAlpha = 0.52;
            this.flashColor = '255, 248, 200';
        }
        if (damage !== null && damage !== undefined) {
            this.spawnPopup(damage, a.cx, a.cy - a.radius * 0.45, isCrit ? 'crit' : 'normal');
        }
    }

    // 1. 通常攻撃（刃の閃き → 180msの間 → 鋭利な斜め一閃 → 時間差で火花＆ダメージ）
    playNormalSlash(damage, isLethal, hooks = {}) {
        this.clearTimers();
        const a = this.anchor;
        const len = Math.max(82, a.radius * 1.45);

        if (typeof audio !== 'undefined' && audio.playSwing) audio.playSwing();
        this.effects.push({ type: 'starFlare', x: a.cx - len * 0.48, y: a.cy - len * 0.42, size: 38, color: '#e0f2fe', start: Date.now(), duration: 220 });

        this.later(400, () => {
            const t = Date.now();
            if (typeof audio !== 'undefined' && audio.playHit) audio.playHit(false);
            this.effects.push({
                type: 'bladeSlash',
                x1: a.cx - len * 0.55, y1: a.cy - len * 0.48,
                x2: a.cx + len * 0.58, y2: a.cy + len * 0.50,
                width: 11,
                outer: '#0284c7',
                core: '#ffffff',
                start: t,
                duration: 260
            });
            this.triggerEnemyHit(null, false, isLethal);
        });

        this.later(560, () => {
            const t = Date.now();
            this.effects.push({ type: 'starFlare', x: a.cx, y: a.cy, size: 54, color: '#ffffff', start: t, duration: 240 });
            this.spawnParticles(a.cx, a.cy, 22, { colors: ['#ffffff', '#bae6fd', '#38bdf8'], speedMin: 2.8, speedVar: 5.5, sizeMin: 2, sizeVar: 3, shape: 'spark' });
            this.spawnPopup(damage, a.cx, a.cy - a.radius * 0.45, 'normal');
            if (hooks.onDamage) hooks.onDamage();
        });

        this.later(1220, () => {
            if (hooks.onDone) hooks.onDone();
        });
    }

    // 2. 会心の一撃（暗転＆集中線 0.55s → 静寂の間 0.35s → 1閃 → クロス2閃 → 時間差衝撃波）
    playCriticalSlash(damage, isLethal, hooks = {}) {
        this.clearTimers();
        const a = this.anchor;
        const len = Math.max(108, a.radius * 1.8);

        if (typeof audio !== 'undefined' && audio.playCritCharge) audio.playCritCharge();
        this.dimColor = '6, 8, 18';
        this.dimTarget = 0.72;
        this.effects.push({ type: 'speedlines', x: a.cx, y: a.cy, color: '253, 224, 71', start: Date.now(), duration: 540 });
        this.effects.push({ type: 'starFlare', x: a.cx, y: a.cy, size: 78, color: '#fde047', start: Date.now() + 80, duration: 420 });

        this.later(900, () => {
            const t = Date.now();
            if (typeof audio !== 'undefined' && audio.playSwing) audio.playSwing();
            this.effects.push({
                type: 'bladeSlash',
                x1: a.cx - len * 0.6, y1: a.cy - len * 0.52,
                x2: a.cx + len * 0.6, y2: a.cy + len * 0.52,
                width: 15,
                outer: '#f59e0b',
                core: '#fffbeb',
                start: t,
                duration: 300
            });
            this.flashAlpha = 0.36;
            this.flashColor = '255, 240, 160';
        });

        this.later(1120, () => {
            const t = Date.now();
            if (typeof audio !== 'undefined' && audio.playHit) audio.playHit(true);
            this.effects.push({
                type: 'bladeSlash',
                x1: a.cx + len * 0.58, y1: a.cy - len * 0.50,
                x2: a.cx - len * 0.58, y2: a.cy + len * 0.50,
                width: 16,
                outer: '#fde047',
                core: '#ffffff',
                start: t,
                duration: 320
            });
            this.effects.push({ type: 'starFlare', x: a.cx, y: a.cy, size: 124, color: '#fde047', start: t, duration: 360 });
            this.triggerEnemyHit(null, true, true);
        });

        this.later(1360, () => {
            const t = Date.now();
            this.effects.push({ type: 'shockRing', x: a.cx, y: a.cy, maxR: Math.max(105, a.radius * 1.48), color: '253, 224, 71', start: t, duration: 480 });
            this.effects.push({ type: 'shockRing', x: a.cx, y: a.cy, maxR: Math.max(76, a.radius * 1.1), color: '255, 255, 255', start: t + 110, duration: 400 });
            this.spawnParticles(a.cx, a.cy, 44, { colors: ['#ffffff', '#fef08a', '#f59e0b', '#fb923c'], speedMin: 3.5, speedVar: 7.5, sizeMin: 2.5, sizeVar: 4, shape: 'spark' });
            this.spawnPopup(damage, a.cx, a.cy - a.radius * 0.45, 'crit');
            if (hooks.onDamage) hooks.onDamage();
        });

        this.later(1850, () => { this.dimTarget = 0; });
        this.later(2020, () => {
            if (hooks.onDone) hooks.onDone();
        });
    }

    // 3. 攻撃呪文（ギラ / ベギラマ / ギガデイン：段階タイムライン）
    playAttackSpell(spellName, damage, isLethal, hooks = {}) {
        this.clearTimers();
        const a = this.anchor;
        const name = spellName || '';

        if (typeof audio !== 'undefined' && audio.playMagic) audio.playMagic();

        if (name.includes('デイン')) {
            // ギガデイン：輪がゆっくり出現 0.75s → ピタッと間 0.43s → 極太落雷 → 一拍後に大爆発＆ダメージ
            this.dimColor = '6, 12, 34';
            this.dimTarget = 0.78;
            this.effects.push({
                type: 'magicCircle',
                x: a.cx, y: a.footY + 4,
                rx: Math.max(92, a.radius * 1.25),
                ry: Math.max(22, a.radius * 0.28),
                color: '#7dd3fc',
                growTime: 750,
                pauseStart: 750,
                pauseEnd: 1180,
                start: Date.now(),
                duration: 2600
            });

            this.later(1180, () => {
                const t = Date.now();
                if (typeof audio !== 'undefined' && audio.playSpellImpact) audio.playSpellImpact('thunder');
                const bolt = this.buildLightningBolt(a.cx + 10, 0, a.cx, a.footY, 56, 4);
                this.effects.push({ type: 'lightning', bolt, thick: true, start: t, duration: 360 });
                this.flashAlpha = 0.78;
                this.flashColor = '225, 246, 255';
                this.shakeUntil = t + 280;
                this.shakeMag = 12;
                this.triggerEnemyHit(null, true, true);
            });

            this.later(1580, () => {
                const t = Date.now();
                if (typeof audio !== 'undefined' && audio.playHit) audio.playHit(true);
                this.shakeUntil = t + 360;
                this.shakeMag = 11;
                this.flashAlpha = 0.42;
                this.flashColor = '186, 230, 253';
                this.effects.push({ type: 'explosionBurst', x: a.cx, y: a.cy + 6, maxR: Math.max(120, a.radius * 1.65), colorCore: '255, 255, 255', colorMid: '125, 211, 252', colorOut: '56, 189, 248', start: t, duration: 560 });
                this.effects.push({ type: 'shockRing', x: a.cx, y: a.footY, maxR: Math.max(125, a.radius * 1.7), color: '186, 230, 253', start: t, duration: 480 });
                this.spawnParticles(a.cx, a.cy, 50, { colors: ['#ffffff', '#fef08a', '#7dd3fc', '#38bdf8'], speedMin: 3.2, speedVar: 7.5, gravity: 0.04, sizeMin: 2, sizeVar: 3.8, shape: 'spark' });
                this.spawnPopup(damage, a.cx, a.cy - a.radius * 0.45, 'crit');
                if (hooks.onDamage) hooks.onDamage();
            });

            this.later(2320, () => { this.dimTarget = 0; });
            this.later(2480, () => { if (hooks.onDone) hooks.onDone(); });
            return;
        }

        if (name.includes('ベギラマ')) {
            // ベギラマ：輪がゆっくり出現 0.72s → ピタッと間 0.38s → 渦6段上昇 → 一拍後に爆炎＆ダメージ
            this.dimColor = '42, 8, 4';
            this.dimTarget = 0.65;
            this.effects.push({
                type: 'magicCircle',
                x: a.cx, y: a.footY + 4,
                rx: Math.max(90, a.radius * 1.2),
                ry: Math.max(22, a.radius * 0.28),
                color: '#fb923c',
                growTime: 720,
                pauseStart: 720,
                pauseEnd: 1100,
                start: Date.now(),
                duration: 2450
            });

            this.later(1100, () => {
                for (let ring = 0; ring < 6; ring++) {
                    this.later(ring * 100, () => {
                        const t = Date.now();
                        this.effects.push({
                            type: 'fireRingStep',
                            x: a.cx,
                            y: a.footY - ring * Math.max(22, a.radius * 0.30),
                            rx: Math.max(66, a.radius * 0.98) - ring * 4,
                            color: ring % 2 === 0 ? '254, 240, 138' : '249, 115, 22',
                            start: t,
                            duration: 420
                        });
                        this.spawnParticles(a.cx, a.footY - ring * 22, 6, { colors: ['#fef08a', '#fb923c', '#ef4444'], spreadX: 80, spreadY: 16, speedMin: 1, speedVar: 2.8, vyBias: -2.6, gravity: -0.05, sizeMin: 2.5, sizeVar: 4, shape: 'glow' });
                    });
                }
            });

            this.later(1820, () => {
                const t = Date.now();
                if (typeof audio !== 'undefined' && audio.playSpellImpact) audio.playSpellImpact('fire');
                this.shakeUntil = t + 440;
                this.shakeMag = 10;
                this.flashAlpha = 0.50;
                this.flashColor = '255, 130, 45';
                this.effects.push({ type: 'explosionBurst', x: a.cx, y: a.cy, maxR: Math.max(115, a.radius * 1.55), colorCore: '255, 250, 200', colorMid: '249, 115, 22', colorOut: '220, 38, 38', start: t, duration: 580 });
                this.spawnParticles(a.cx, a.cy, 48, { colors: ['#fef08a', '#fb923c', '#ef4444', '#ffffff'], spreadX: 60, spreadY: 60, speedMin: 2.5, speedVar: 6.5, vyBias: -1.8, gravity: -0.02, sizeMin: 3, sizeVar: 5, shape: 'glow' });
                this.triggerEnemyHit(damage, true, isLethal);
                if (hooks.onDamage) hooks.onDamage();
            });

            this.later(2380, () => { this.dimTarget = 0; });
            this.later(2540, () => { if (hooks.onDone) hooks.onDone(); });
            return;
        }

        // ギラ・メラ：手元にゆっくり灯る → 間 → 飛翔 → 着弾硬直 → 一拍後に火柱＆衝撃波＆ダメージ
        this.effects.push({ type: 'chargeOrb', x: 96, y: 340, maxR: 26, colorInner: '#ffffff', colorMid: '#fde047', colorOuter: '#f97316', start: Date.now(), duration: 500 });

        this.later(640, () => {
            this.effects.push({ type: 'fireball', sx: 96, sy: 340, ex: a.cx, ey: a.cy, start: Date.now(), duration: 260 });
        });

        this.later(900, () => {
            const t = Date.now();
            if (typeof audio !== 'undefined' && audio.playHit) audio.playHit(false);
            this.flashAlpha = 0.40;
            this.flashColor = '255, 200, 100';
            this.effects.push({ type: 'starFlare', x: a.cx, y: a.cy, size: 78, color: '#fde047', start: t, duration: 240 });
            this.triggerEnemyHit(null, false, isLethal);
        });

        this.later(1120, () => {
            const t = Date.now();
            if (typeof audio !== 'undefined' && audio.playSpellImpact) audio.playSpellImpact('fire');
            this.shakeUntil = t + 300;
            this.shakeMag = 8;
            this.effects.push({ type: 'firePillar', x: a.cx, y: a.footY + 6, w: Math.max(80, a.radius * 1.15), h: Math.max(165, a.radius * 2.2), start: t, duration: 580 });
            this.effects.push({ type: 'shockRing', x: a.cx, y: a.footY, maxR: Math.max(92, a.radius * 1.3), color: '251, 146, 60', start: t + 80, duration: 420 });
            this.spawnParticles(a.cx, a.cy, 32, { colors: ['#fef08a', '#fb923c', '#ef4444', '#ffffff'], speedMin: 2, speedVar: 5.2, vyBias: -2.6, gravity: -0.04, sizeMin: 2.5, sizeVar: 4.5, shape: 'glow' });
            this.spawnPopup(damage, a.cx, a.cy - a.radius * 0.45, 'normal');
            if (hooks.onDamage) hooks.onDamage();
        });

        this.later(1820, () => { if (hooks.onDone) hooks.onDone(); });
    }

    // 4. プレイヤー回復（魔法陣・光柱なし：一拍の間 → ステータスHP数値＆バーが上品に発光しながら回復）
    playPlayerHeal(fromHp, toHp, isSpell = true, hooks = {}) {
        this.clearTimers();
        if (isSpell && typeof audio !== 'undefined' && audio.playMagic) audio.playMagic();
        this.later(380, () => {
            const t = Date.now();
            if (typeof audio !== 'undefined' && audio.playHeal) audio.playHeal();
            this.hpGlowStart = t;
            this.hpAnim = { from: fromHp, to: toHp, start: t, duration: 480 };
            if (hooks.onHeal) hooks.onHeal();
        });
        this.later(1260, () => {
            this.hpAnim = null;
            if (hooks.onDone) hooks.onDone();
        });
    }

    // 4b. プレイヤーMP回復（ステータスMP数値＆バーがシアンに発光）
    playPlayerMpHeal(fromMp, toMp, hooks = {}) {
        this.clearTimers();
        this.later(340, () => {
            const t = Date.now();
            if (typeof audio !== 'undefined' && audio.playHeal) audio.playHeal();
            this.mpGlowStart = t;
            this.mpAnim = { from: fromMp, to: toMp, start: t, duration: 440 };
            if (hooks.onHeal) hooks.onHeal();
        });
        this.later(1160, () => {
            this.mpAnim = null;
            if (hooks.onDone) hooks.onDone();
        });
    }

    // 4c. 敵の回復呪文
    playEnemyHeal(power, hooks = {}) {
        this.clearTimers();
        const a = this.anchor;
        if (typeof audio !== 'undefined' && audio.playMagic) audio.playMagic();
        this.effects.push({
            type: 'magicCircle',
            x: a.cx, y: a.footY + 4,
            rx: Math.max(76, a.radius * 1.05),
            ry: Math.max(18, a.radius * 0.24),
            color: '#4ade80',
            growTime: 520,
            pauseStart: 520,
            pauseEnd: 760,
            start: Date.now(),
            duration: 1450
        });
        this.later(760, () => {
            if (typeof audio !== 'undefined' && audio.playHeal) audio.playHeal();
            this.spawnParticles(a.cx, a.cy, 24, { colors: ['#4ade80', '#bbf7d0', '#ffffff'], spreadX: a.radius, spreadY: a.radius * 0.8, speedMin: 0.5, speedVar: 1.5, vyBias: -2.2, gravity: -0.02, sizeMin: 2, sizeVar: 3.5, shape: 'star' });
            this.spawnPopup(`+${power}`, a.cx, a.cy - a.radius * 0.45, 'heal');
            if (hooks.onHeal) hooks.onHeal();
        });
        this.later(1480, () => { if (hooks.onDone) hooks.onDone(); });
    }

    // 5. 敵の攻撃（引きタメ → 一瞬の間 → 突進／ブレス／呪文 → 画面端の赤い衝撃ビネット）
    playEnemyAction(kind, damage, hooks = {}) {
        this.clearTimers();
        const a = this.anchor;

        if (kind === 'breath') {
            this.enemy.lungeAnim = { mode: 'windup', start: Date.now(), duration: 550 };
            this.dimColor = '44, 6, 8';
            this.dimTarget = 0.48;
            if (typeof audio !== 'undefined' && audio.playEnemyWindup) audio.playEnemyWindup(true);
            this.spawnParticles(a.cx, a.cy, 22, { colors: ['#fef08a', '#fb923c', '#ef4444'], spreadX: 70, spreadY: 50, speedMin: 0.4, speedVar: 1.5, gravity: -0.02, sizeMin: 2.5, sizeVar: 4, shape: 'glow', durMin: 420, durVar: 180 });

            this.later(900, () => {
                const t = Date.now();
                if (typeof audio !== 'undefined' && audio.playSpellImpact) audio.playSpellImpact('fire');
                this.enemy.lungeAnim = { mode: 'strike', start: t, duration: 500 };
                this.effects.push({ type: 'breathWave', sx: a.cx, sy: a.cy, start: t, duration: 600 });
                this.spawnParticles(a.cx, a.cy + 10, 50, { colors: ['#fef08a', '#fb923c', '#ef4444', '#dc2626'], angleBase: Math.PI / 2, angleSpread: 1.4, speedMin: 3.2, speedVar: 6.8, gravity: 0.05, sizeMin: 4, sizeVar: 7, shape: 'glow', delayMax: 160 });
            });

            this.later(1180, () => {
                const t = Date.now();
                if (typeof audio !== 'undefined' && audio.playPlayerHit) audio.playPlayerHit();
                this.shakeUntil = t + 380;
                this.shakeMag = 10;
                this.vignetteAlpha = 0.90;
                this.vignetteColor = '239, 68, 68';
                this.spawnPopup(damage, 198, 72, 'damage');
                if (hooks.onDamage) hooks.onDamage();
            });

            this.later(1720, () => { this.dimTarget = 0; });
            this.later(1860, () => { if (hooks.onDone) hooks.onDone(); });
            return;
        }

        if (kind === 'spell') {
            if (typeof audio !== 'undefined' && audio.playMagic) audio.playMagic();
            this.dimColor = '34, 10, 12';
            this.dimTarget = 0.36;
            this.effects.push({ type: 'chargeOrb', x: a.cx, y: a.cy, maxR: 28, colorInner: '#ffffff', colorMid: '#fde047', colorOuter: '#f97316', start: Date.now(), duration: 520 });

            this.later(660, () => {
                this.effects.push({ type: 'fireball', sx: a.cx, sy: a.cy, ex: 110, ey: 95, start: Date.now(), duration: 240 });
            });

            this.later(900, () => {
                const t = Date.now();
                if (typeof audio !== 'undefined' && audio.playPlayerHit) audio.playPlayerHit();
                if (typeof audio !== 'undefined' && audio.playSpellImpact) audio.playSpellImpact('fire');
                this.shakeUntil = t + 320;
                this.shakeMag = damage >= 20 ? 10 : 7;
                this.vignetteAlpha = 0.85;
                this.vignetteColor = '239, 68, 68';
                this.spawnPopup(damage, 198, 72, 'damage');
                if (hooks.onDamage) hooks.onDamage();
            });

            this.later(1440, () => { this.dimTarget = 0; });
            this.later(1560, () => { if (hooks.onDone) hooks.onDone(); });
            return;
        }

        // 通常攻撃・物理特殊攻撃：後ろへ引く → 200msのタメ間 → 突進衝突
        this.enemy.lungeAnim = { mode: 'windup', start: Date.now(), duration: 360 };
        if (typeof audio !== 'undefined' && audio.playEnemyWindup) audio.playEnemyWindup(false);

        this.later(560, () => {
            const t = Date.now();
            this.enemy.lungeAnim = { mode: 'strike', start: t, duration: 420 };
            if (typeof audio !== 'undefined' && audio.playPlayerHit) audio.playPlayerHit();
            this.shakeUntil = t + 280;
            this.shakeMag = damage >= 20 ? 10 : 7;
            this.vignetteAlpha = 0.82;
            this.vignetteColor = '239, 68, 68';
            this.spawnPopup(damage, 198, 72, 'damage');
            if (hooks.onDamage) hooks.onDamage();
        });

        this.later(1220, () => { if (hooks.onDone) hooks.onDone(); });
    }

    // 6. 敵撃破クライマックス（静寂の間 → 消滅SE＋水平スライス分解 → 余韻の光の粒 → 完了）
    playDefeatSequence(hooks = {}) {
        this.clearTimers();
        const a = this.anchor;
        this.dimTarget = 0;

        this.later(420, () => {
            const t = Date.now();
            if (typeof audio !== 'undefined' && audio.playEnemyDefeat) audio.playEnemyDefeat();
            this.enemy.dissolveStart = t;
            this.enemy.dissolve = 0.001;
            this.flashAlpha = 0.45;
            this.flashColor = '255, 255, 255';
        });

        this.later(880, () => {
            this.spawnParticles(a.cx, a.cy, 52, {
                colors: ['#ffffff', '#e9d5ff', '#c084fc', '#fde047'],
                spreadX: a.radius * 1.4,
                spreadY: a.radius * 1.2,
                speedMin: 0.4,
                speedVar: 2.0,
                vyBias: -2.0,
                gravity: -0.02,
                sizeMin: 2,
                sizeVar: 3.8,
                shape: 'star',
                delayMax: 340,
                durMin: 520,
                durVar: 320
            });
        });

        this.later(1480, () => {
            if (hooks.onDone) hooks.onDone();
        });
    }

    getStatusDisplay(player, now) {
        let displayHp = player.hp;
        if (this.hpAnim) {
            const ap = Math.min(1, (now - this.hpAnim.start) / this.hpAnim.duration);
            const ease = 1 - Math.pow(1 - ap, 2);
            displayHp = Math.round(this.hpAnim.from + (this.hpAnim.to - this.hpAnim.from) * ease);
            if (ap >= 1) this.hpAnim = null;
        }
        const hpElapsed = this.hpGlowStart ? (now - this.hpGlowStart) : 99999;
        const hpGlow = hpElapsed < this.hpGlowDuration ? Math.sin((hpElapsed / this.hpGlowDuration) * Math.PI) : 0;

        let displayMp = player.mp;
        if (this.mpAnim) {
            const ap = Math.min(1, (now - this.mpAnim.start) / this.mpAnim.duration);
            const ease = 1 - Math.pow(1 - ap, 2);
            displayMp = Math.round(this.mpAnim.from + (this.mpAnim.to - this.mpAnim.from) * ease);
            if (ap >= 1) this.mpAnim = null;
        }
        const mpElapsed = this.mpGlowStart ? (now - this.mpGlowStart) : 99999;
        const mpGlow = mpElapsed < this.mpGlowDuration ? Math.sin((mpElapsed / this.mpGlowDuration) * Math.PI) : 0;

        return { displayHp, hpGlow, displayMp, mpGlow };
    }

    getScreenShake(now) {
        if (now >= this.shakeUntil) return { x: 0, y: 0 };
        return {
            x: Math.round((Math.random() - 0.5) * 2 * this.shakeMag),
            y: Math.round((Math.random() - 0.5) * 2 * this.shakeMag)
        };
    }

    getEnemyTransform(now) {
        const e = this.enemy;
        if (e.dissolve > 0) {
            e.dissolve = Math.min(1, (now - e.dissolveStart) / 920);
        }

        let lungeScale = 0;
        let lungeY = 0;
        if (e.lungeAnim) {
            const p = (now - e.lungeAnim.start) / e.lungeAnim.duration;
            if (e.lungeAnim.mode === 'windup') {
                const k = Math.min(1, p);
                lungeScale = -0.12 * Math.sin(k * Math.PI * 0.5);
                lungeY = -12 * Math.sin(k * Math.PI * 0.5);
                if (p >= 2.6) e.lungeAnim = null;
            } else if (e.lungeAnim.mode === 'strike') {
                if (p >= 1) {
                    e.lungeAnim = null;
                } else if (p < 0.35) {
                    const k = p / 0.35;
                    lungeScale = -0.08 + 0.42 * Math.sin(k * Math.PI * 0.5);
                    lungeY = -10 + 42 * Math.sin(k * Math.PI * 0.5);
                } else {
                    const k = (p - 0.35) / 0.65;
                    lungeScale = 0.34 * (1 - k);
                    lungeY = 32 * (1 - k);
                }
            }
        }

        const frozen = now < e.hitStopUntil;
        const breath = frozen ? 0 : Math.sin(now * 0.0032);
        const scaleX = 1 + breath * 0.022 + e.squash * 0.14 + lungeScale;
        const scaleY = 1 - breath * 0.022 - e.squash * 0.14 + lungeScale;
        if (!frozen) e.squash *= 0.84;

        let sx = 0, sy = 0;
        if (now < e.shakeUntil) {
            sx = Math.round((Math.random() - 0.5) * 2 * e.shakeMag);
            sy = Math.round((Math.random() - 0.5) * 2 * e.shakeMag);
        }

        return {
            scaleX,
            scaleY,
            offsetX: sx,
            offsetY: sy + lungeY,
            isWhite: now < e.hitFlashUntil,
            dissolve: e.dissolve
        };
    }

    renderDim(ctx, width, height) {
        this.dimAlpha += (this.dimTarget - this.dimAlpha) * 0.14;
        if (this.dimAlpha > 0.01) {
            ctx.fillStyle = `rgba(${this.dimColor}, ${this.dimAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, width, height);
        }
    }

    renderEffects(ctx, now) {
        this.effects = this.effects.filter(ef => (now - ef.start) < ef.duration);
        for (const ef of this.effects) {
            if (now < ef.start) continue;
            const p = Math.min(1, (now - ef.start) / ef.duration);
            ctx.save();

            if (ef.type === 'bladeSlash') {
                const sweep = Math.min(1, p * 2.6);
                const fade = 1 - Math.pow(p, 1.4);
                const cx = ef.x1 + (ef.x2 - ef.x1) * sweep;
                const cy = ef.y1 + (ef.y2 - ef.y1) * sweep;
                const tailP = Math.max(0, (p - 0.18) / 0.82);
                const tx = ef.x1 + (ef.x2 - ef.x1) * tailP;
                const ty = ef.y1 + (ef.y2 - ef.y1) * tailP;
                const dx = cx - tx, dy = cy - ty;
                const dist = Math.hypot(dx, dy) || 1;
                const nx = -dy / dist, ny = dx / dist;
                const mx = (tx + cx) * 0.5, my = (ty + cy) * 0.5;
                const halfW = ef.width * Math.sin(Math.min(1, sweep) * Math.PI * 0.65) * fade;

                ctx.globalAlpha = fade * 0.55;
                ctx.fillStyle = '#081020';
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.quadraticCurveTo(mx + nx * (halfW + 3), my + ny * (halfW + 3), cx, cy);
                ctx.quadraticCurveTo(mx - nx * (halfW + 3), my - ny * (halfW + 3), tx, ty);
                ctx.fill();

                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = fade * 0.95;
                ctx.fillStyle = ef.outer;
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.quadraticCurveTo(mx + nx * (halfW + 2), my + ny * (halfW + 2), cx, cy);
                ctx.quadraticCurveTo(mx - nx * (halfW + 2), my - ny * (halfW + 2), tx, ty);
                ctx.fill();

                ctx.globalAlpha = fade;
                ctx.fillStyle = ef.core;
                ctx.beginPath();
                ctx.moveTo(tx, ty);
                ctx.quadraticCurveTo(mx + nx * (halfW * 0.45), my + ny * (halfW * 0.45), cx, cy);
                ctx.quadraticCurveTo(mx - nx * (halfW * 0.45), my - ny * (halfW * 0.45), tx, ty);
                ctx.fill();
            } else if (ef.type === 'magicCircle') {
                const elapsed = now - ef.start;
                const growTime = ef.growTime || (ef.duration * 0.32);
                const grow = Math.min(1, elapsed / growTime);
                const easeGrow = 1 - Math.pow(1 - grow, 3);
                const inPause = ef.pauseStart !== undefined && elapsed >= ef.pauseStart && elapsed <= ef.pauseEnd;
                const rotTime = (ef.pauseStart !== undefined)
                    ? (elapsed < ef.pauseStart ? elapsed : (elapsed <= ef.pauseEnd ? ef.pauseStart : ef.pauseStart + (elapsed - ef.pauseEnd) * 1.4))
                    : elapsed;
                const fade = p < 0.14 ? p / 0.14 : (p > 0.84 ? (1 - p) / 0.16 : 1);
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = Math.max(0, fade * (inPause ? 1.0 : 0.90));
                ctx.translate(ef.x, ef.y);
                ctx.scale(easeGrow, (ef.ry / ef.rx) * easeGrow);
                ctx.rotate((rotTime / 1000) * Math.PI * 0.85);
                ctx.strokeStyle = ef.color;
                ctx.lineWidth = 3.5;
                ctx.beginPath(); ctx.arc(0, 0, ef.rx, 0, Math.PI * 2); ctx.stroke();
                ctx.lineWidth = 1.8;
                ctx.beginPath(); ctx.arc(0, 0, ef.rx * 0.82, 0, Math.PI * 2); ctx.stroke();
                for (let tri = 0; tri < 2; tri++) {
                    ctx.beginPath();
                    for (let k = 0; k < 3; k++) {
                        const ang = (k * 2 * Math.PI / 3) + (tri * Math.PI / 3);
                        const px = Math.cos(ang) * ef.rx * 0.82;
                        const py = Math.sin(ang) * ef.rx * 0.82;
                        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
            } else if (ef.type === 'chargeOrb') {
                ctx.globalCompositeOperation = 'lighter';
                const r = ef.maxR * Math.sin(p * Math.PI);
                const g = ctx.createRadialGradient(ef.x, ef.y, 1, ef.x, ef.y, Math.max(2, r));
                g.addColorStop(0, ef.colorInner);
                g.addColorStop(0.45, ef.colorMid);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(ef.x, ef.y, Math.max(2, r), 0, Math.PI * 2); ctx.fill();
            } else if (ef.type === 'fireRingStep') {
                ctx.globalCompositeOperation = 'lighter';
                const fade = 1 - p;
                const rx = ef.rx * (0.7 + p * 0.45);
                ctx.strokeStyle = `rgba(${ef.color}, ${(fade * 0.92).toFixed(3)})`;
                ctx.lineWidth = 8 * fade + 2;
                ctx.beginPath();
                ctx.ellipse(ef.x, ef.y - p * 26, rx, 16, 0, 0, Math.PI * 2);
                ctx.stroke();
            } else if (ef.type === 'explosionBurst') {
                ctx.globalCompositeOperation = 'lighter';
                const r = 12 + (1 - Math.pow(1 - p, 2.5)) * ef.maxR;
                const fade = 1 - Math.pow(p, 1.4);
                const g = ctx.createRadialGradient(ef.x, ef.y, 4, ef.x, ef.y, r);
                g.addColorStop(0, `rgba(${ef.colorCore}, ${(fade * 0.95).toFixed(3)})`);
                g.addColorStop(0.45, `rgba(${ef.colorMid}, ${(fade * 0.72).toFixed(3)})`);
                g.addColorStop(1, `rgba(${ef.colorOut}, 0)`);
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(ef.x, ef.y, r, 0, Math.PI * 2); ctx.fill();
            } else if (ef.type === 'shockRing') {
                ctx.globalCompositeOperation = 'lighter';
                const r = 10 + (1 - Math.pow(1 - p, 3)) * ef.maxR;
                ctx.strokeStyle = `rgba(${ef.color}, ${(1 - p) * 0.92})`;
                ctx.lineWidth = 5 * (1 - p) + 1;
                ctx.beginPath();
                ctx.ellipse(ef.x, ef.y, r, r * 0.36, 0, 0, Math.PI * 2);
                ctx.stroke();
            } else if (ef.type === 'starFlare') {
                ctx.globalCompositeOperation = 'lighter';
                const s = ef.size * Math.sin(p * Math.PI);
                ctx.globalAlpha = 1 - p;
                ctx.fillStyle = ef.color;
                for (let rot = 0; rot < 2; rot++) {
                    ctx.save();
                    ctx.translate(ef.x, ef.y);
                    ctx.rotate(rot * Math.PI / 4);
                    ctx.beginPath();
                    ctx.moveTo(0, -s); ctx.lineTo(s * 0.12, -s * 0.12);
                    ctx.lineTo(s, 0); ctx.lineTo(s * 0.12, s * 0.12);
                    ctx.lineTo(0, s); ctx.lineTo(-s * 0.12, s * 0.12);
                    ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.12, -s * 0.12);
                    ctx.closePath(); ctx.fill();
                    ctx.restore();
                }
            } else if (ef.type === 'speedlines') {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = (1 - p) * 0.72;
                ctx.strokeStyle = `rgba(${ef.color}, 0.85)`;
                for (let i = 0; i < 28; i++) {
                    const ang = (i / 28) * Math.PI * 2 + p * 0.18;
                    const rIn = 80 + (i % 3) * 26;
                    ctx.lineWidth = 1.5 + (i % 2);
                    ctx.beginPath();
                    ctx.moveTo(ef.x + Math.cos(ang) * rIn, ef.y + Math.sin(ang) * rIn);
                    ctx.lineTo(ef.x + Math.cos(ang) * 340, ef.y + Math.sin(ang) * 340);
                    ctx.stroke();
                }
            } else if (ef.type === 'fireball') {
                ctx.globalCompositeOperation = 'lighter';
                const x = ef.sx + (ef.ex - ef.sx) * p;
                const y = ef.sy + (ef.ey - ef.sy) * p - Math.sin(p * Math.PI) * 38;
                const g = ctx.createRadialGradient(x, y, 2, x, y, 32);
                g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#fde047'); g.addColorStop(0.7, '#f97316'); g.addColorStop(1, 'rgba(220,38,38,0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(x, y, 32, 0, Math.PI * 2); ctx.fill();
            } else if (ef.type === 'firePillar') {
                ctx.globalCompositeOperation = 'lighter';
                const fade = 1 - p;
                const curH = ef.h * Math.min(1, p * 3.0);
                const g = ctx.createLinearGradient(ef.x, ef.y, ef.x, ef.y - curH);
                g.addColorStop(0, `rgba(255, 245, 160, ${fade * 0.95})`);
                g.addColorStop(0.45, `rgba(251, 146, 60, ${fade * 0.82})`);
                g.addColorStop(1, 'rgba(220, 38, 38, 0)');
                ctx.fillStyle = g;
                const w = ef.w * (0.7 + Math.sin(p * Math.PI) * 0.45);
                ctx.beginPath();
                ctx.ellipse(ef.x, ef.y - curH * 0.45, w * 0.5, curH * 0.55, 0, 0, Math.PI * 2);
                ctx.fill();
            } else if (ef.type === 'lightning') {
                ctx.globalCompositeOperation = 'lighter';
                const fade = 1 - p;
                const mult = ef.thick ? 1.45 : 1.0;
                const drawBolt = (w, col, a) => {
                    ctx.globalAlpha = a * fade;
                    ctx.strokeStyle = col;
                    ctx.lineWidth = w * mult;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    for (const [ax, ay, bx, by] of ef.bolt.main) { ctx.moveTo(ax, ay); ctx.lineTo(bx, by); }
                    ctx.stroke();
                    ctx.lineWidth = w * mult * 0.5;
                    ctx.beginPath();
                    for (const [ax, ay, mx, my, bx, by] of ef.bolt.branches) { ctx.moveTo(ax, ay); ctx.lineTo(mx, my); ctx.lineTo(bx, by); }
                    ctx.stroke();
                };
                drawBolt(12, '#38bdf8', 0.45);
                drawBolt(6, '#bae6fd', 0.88);
                drawBolt(2.5, '#ffffff', 1.0);
            } else if (ef.type === 'breathWave') {
                ctx.globalCompositeOperation = 'lighter';
                const fade = 1 - Math.pow(p, 1.5);
                const y = ef.sy + p * 240;
                const r = 28 + p * 230;
                const g = ctx.createRadialGradient(ef.sx, y, 8, ef.sx, y, r);
                g.addColorStop(0, `rgba(255, 250, 200, ${fade * 0.92})`);
                g.addColorStop(0.42, `rgba(251, 146, 60, ${fade * 0.78})`);
                g.addColorStop(0.75, `rgba(220, 38, 38, ${fade * 0.52})`);
                g.addColorStop(1, 'rgba(153, 27, 27, 0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(ef.sx, y, r, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        }

        // パーティクル
        this.particles = this.particles.filter(pt => (now - pt.start) < pt.duration);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const pt of this.particles) {
            if (now < pt.start) continue;
            const p = (now - pt.start) / pt.duration;
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vx *= pt.drag;
            pt.vy = pt.vy * pt.drag + pt.gravity;
            ctx.globalAlpha = Math.max(0, 1 - p);
            ctx.fillStyle = pt.color;
            if (pt.shape === 'glow') {
                ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 - p * 0.4), 0, Math.PI * 2); ctx.fill();
            } else if (pt.shape === 'star') {
                const s = pt.size * (1 - p * 0.3);
                ctx.fillRect(Math.round(pt.x - s), Math.round(pt.y - 1), Math.round(s * 2), 2);
                ctx.fillRect(Math.round(pt.x - 1), Math.round(pt.y - s), 2, Math.round(s * 2));
            } else {
                ctx.strokeStyle = pt.color;
                ctx.lineWidth = Math.max(1.5, pt.size * 0.6);
                ctx.beginPath();
                ctx.moveTo(pt.x, pt.y);
                ctx.lineTo(pt.x - pt.vx * 2.4, pt.y - pt.vy * 2.4);
                ctx.stroke();
            }
        }
        ctx.restore();

        // 数値ポップアップ
        this.popups = this.popups.filter(pop => (now - pop.start) < pop.duration);
        for (const pop of this.popups) {
            const p = (now - pop.start) / pop.duration;
            pop.y += pop.vy;
            pop.vy = Math.min(2.0, pop.vy + 0.32);
            const alpha = p > 0.72 ? (1 - p) / 0.28 : 1;
            const size = Math.round(24 * pop.scale * (p < 0.12 ? (0.7 + p * 3.5) : 1));
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
            ctx.font = `bold ${size}px monospace`;
            ctx.textAlign = 'center';
            ctx.lineWidth = 5;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.95)';
            ctx.strokeText(pop.text, Math.round(pop.x), Math.round(pop.y));
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
            ctx.restore();
        }
    }

    renderOverlays(ctx, width, height) {
        if (this.flashAlpha > 0.01) {
            ctx.fillStyle = `rgba(${this.flashColor}, ${this.flashAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, width, height);
            this.flashAlpha *= 0.80;
        }
        if (this.vignetteAlpha > 0.01) {
            const cx = width / 2;
            const cy = height / 2;
            const vg = ctx.createRadialGradient(cx, cy, width * 0.34, cx, cy, height * 0.62);
            vg.addColorStop(0, `rgba(${this.vignetteColor}, 0)`);
            vg.addColorStop(1, `rgba(${this.vignetteColor}, ${(this.vignetteAlpha * 0.68).toFixed(3)})`);
            ctx.fillStyle = vg;
            ctx.fillRect(0, 0, width, height);
            this.vignetteAlpha *= 0.86;
        }
    }
}
