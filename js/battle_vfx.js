// 本気版 戦闘ビジュアルエフェクト＆モンスターモーションエンジン (v3.0.2)
// Canvas 2D 加算発光(lighter)・多層三日月剣閃・集中線・フラクタル分岐落雷・炎の渦・回転魔法陣・敵呼吸/突進/白飛び/撃破分解消滅

class BattleVFX {
    constructor() {
        this.whiteCache = {};
        this.reset();
    }

    reset() {
        this.effects = [];
        this.particles = [];
        this.popups = [];
        this.banner = null;

        this.shakeUntil = 0;
        this.shakeMag = 0;
        this.dimAlpha = 0;
        this.dimColor = '0, 0, 0';
        this.flashAlpha = 0;
        this.flashColor = '255, 255, 255';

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

    showBanner(text, accent = '#ffd166') {
        this.banner = { text, accent, start: Date.now(), duration: 950 };
    }

    spawnParticles(cx, cy, count, opts) {
        const now = Date.now();
        for (let i = 0; i < count; i++) {
            const ang = opts.angleBase !== undefined
                ? opts.angleBase + (Math.random() - 0.5) * (opts.angleSpread || Math.PI * 2)
                : Math.random() * Math.PI * 2;
            const spd = (opts.speedMin || 1.5) + Math.random() * (opts.speedVar || 4.5);
            this.particles.push({
                x: cx + (Math.random() - 0.5) * (opts.spreadX || 24),
                y: cy + (Math.random() - 0.5) * (opts.spreadY || 24),
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd + (opts.vyBias || 0),
                gravity: opts.gravity ?? 0.12,
                drag: opts.drag ?? 0.96,
                size: (opts.sizeMin || 2) + Math.random() * (opts.sizeVar || 4),
                color: opts.colors[i % opts.colors.length],
                shape: opts.shape || 'spark',
                start: now + (opts.delayMax ? Math.random() * opts.delayMax : 0),
                duration: (opts.durMin || 360) + Math.random() * (opts.durVar || 260)
            });
        }
    }

    spawnPopup(text, target = 'enemy', style = 'normal') {
        const now = Date.now();
        const x = target === 'enemy' ? 300 + (Math.random() - 0.5) * 20 : 95;
        const y = target === 'enemy' ? 185 : 95;
        const styles = {
            normal: { color: '#ffffff', scale: 1.15, prefix: '' },
            crit:   { color: '#fde047', scale: 1.45, prefix: '会心! ' },
            damage: { color: '#ff5252', scale: 1.2,  prefix: '' },
            heal:   { color: '#4ade80', scale: 1.25, prefix: '+' },
            mp:     { color: '#38bdf8', scale: 1.15, prefix: 'MP+' }
        };
        const cfg = styles[style] || styles.normal;
        this.popups.push({
            text: `${cfg.prefix}${text}`,
            x,
            y,
            vy: -5.0,
            color: cfg.color,
            scale: cfg.scale,
            start: now,
            duration: 1020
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
            d *= 0.55;
        }
        const branches = [];
        for (let i = 2; i < cur.length - 2; i += 4) {
            const [bx, by] = cur[i];
            const dir = Math.random() < 0.5 ? -1 : 1;
            const ex = bx + dir * (28 + Math.random() * 38);
            const ey = by + 26 + Math.random() * 36;
            branches.push([bx, by, (bx + ex) / 2 + dir * 10, (by + ey) / 2, ex, ey]);
        }
        return { main: cur, branches };
    }

    triggerEnemyHit(damage, isCrit = false, isLethal = false) {
        const now = Date.now();
        this.enemy.hitFlashUntil = now + (isLethal ? (isCrit ? 290 : 210) : (isCrit ? 200 : 130));
        this.enemy.hitStopUntil = now + (isLethal ? (isCrit ? 165 : 120) : (isCrit ? 85 : 45));
        this.enemy.shakeUntil = now + (isLethal ? 480 : (isCrit ? 420 : 280));
        this.enemy.shakeMag = isLethal ? (isCrit ? 16 : 12) : (isCrit ? 14 : 9);
        this.enemy.squash = isLethal ? 1.15 : (isCrit ? 1.0 : 0.65);
        if (isCrit || isLethal) {
            this.shakeUntil = now + (isCrit ? 400 : 260);
            this.shakeMag = isCrit ? (isLethal ? 13 : 10) : 7;
            this.flashAlpha = isCrit ? 0.72 : 0.44;
            this.flashColor = isCrit ? '255, 244, 190' : '255, 255, 255';
        }
        if (damage !== undefined && damage !== null) {
            this.spawnPopup(damage, 'enemy', isCrit ? 'crit' : 'normal');
        }
    }

    // 0. 攻撃の「タメ」（通常：刃の閃き / 会心：暗転＋集中線＋黄金の閃光）
    playAttackWindup(isCritical = false) {
        const now = Date.now();
        const cx = 300;
        const cy = 215;
        if (!isCritical) {
            this.effects.push({ type: 'starFlare', x: cx - 56, y: cy - 42, size: 42, color: '#bae6fd', start: now, duration: 220 });
            this.spawnParticles(cx - 56, cy - 42, 8, { colors: ['#ffffff', '#7dd3fc'], speedMin: 1.0, speedVar: 2.5, sizeMin: 1.5, sizeVar: 2, shape: 'star', durMin: 180, durVar: 120 });
            return;
        }
        // 会心の一撃：予告タメ（暗転＋集中線＋バナー＋黄金閃光）
        this.showBanner('💥 かいしんの いちげき！！', '#fde047');
        this.dimColor = '8, 6, 20';
        this.dimAlpha = 0.68;
        this.flashAlpha = 0.32;
        this.flashColor = '255, 240, 150';
        this.effects.push({ type: 'speedlines', x: cx, y: cy, color: '255, 232, 130', start: now, duration: 560 });
        this.effects.push({ type: 'starFlare', x: cx, y: cy - 12, size: 96, color: '#fde047', start: now, duration: 420 });
        this.spawnParticles(cx, cy, 20, { colors: ['#ffffff', '#fef08a', '#f59e0b'], spreadX: 90, spreadY: 90, speedMin: 0.6, speedVar: 2.2, gravity: 0, sizeMin: 2, sizeVar: 3, shape: 'star', durMin: 360, durVar: 180 });
    }

    // 1. 通常斬撃 / 会心の一撃（着弾・解放フェーズ）
    playSlash(isCritical, damage, isLethal = false) {
        const now = Date.now();
        const cx = 300;
        const cy = 215;

        if (!isCritical) {
            this.effects.push({ type: 'crescent', x: cx, y: cy, angle: -0.62, radius: isLethal ? 112 : 96, colorOuter: '#38bdf8', colorInner: '#ffffff', start: now, duration: 340 });
            this.effects.push({ type: 'shockRing', x: cx, y: cy, maxR: isLethal ? 118 : 92, color: '147, 197, 253', start: now + 25, duration: 360 });
            if (isLethal) {
                this.effects.push({ type: 'starFlare', x: cx, y: cy, size: 95, color: '#e0f2fe', start: now + 20, duration: 320 });
            }
            this.spawnParticles(cx, cy, isLethal ? 34 : 24, { colors: ['#ffffff', '#7dd3fc', '#38bdf8'], speedMin: 3, speedVar: 6.8, sizeMin: 2, sizeVar: 3.8, shape: 'spark' });
            this.triggerEnemyHit(damage, false, isLethal);
            return;
        }

        // 会心の一撃・解放：黄金クロス三日月＋スターフレア＋二重衝撃波
        this.dimColor = '10, 8, 22';
        this.dimAlpha = Math.max(this.dimAlpha, 0.62);
        this.effects.push({ type: 'speedlines', x: cx, y: cy, color: '255, 232, 130', start: now, duration: 420 });
        this.effects.push({ type: 'crescent', x: cx, y: cy, angle: -0.68, radius: 126, colorOuter: '#f59e0b', colorInner: '#fffbeb', start: now, duration: 380 });
        this.effects.push({ type: 'crescent', x: cx, y: cy, angle: 0.72, radius: 122, colorOuter: '#fde047', colorInner: '#ffffff', start: now + 70, duration: 380 });
        this.effects.push({ type: 'starFlare', x: cx, y: cy, size: 132, color: '#fde047', start: now + 40, duration: 400 });
        this.effects.push({ type: 'shockRing', x: cx, y: cy, maxR: 144, color: '253, 224, 71', start: now + 30, duration: 440 });
        this.effects.push({ type: 'shockRing', x: cx, y: cy, maxR: 108, color: '255, 255, 255', start: now + 90, duration: 380 });
        this.spawnParticles(cx, cy, 48, { colors: ['#ffffff', '#fef08a', '#f59e0b', '#fb923c'], speedMin: 3.5, speedVar: 8.8, sizeMin: 2.5, sizeVar: 4.5, shape: 'spark', delayMax: 70 });
        this.triggerEnemyHit(damage, true, isLethal);
    }

    // 1.5 呪文詠唱の「タメ」演出（暗雲・魔法陣展開・チャージ粒子）
    playSpellCharge(spellName, target = 'enemy') {
        const now = Date.now();
        const name = spellName || '';
        const cx = target === 'enemy' ? 300 : 95;
        const cy = target === 'enemy' ? 215 : 130;

        if (name.includes('デイン')) {
            this.showBanner(`⚡ ${name}！！`, '#7dd3fc');
            this.dimColor = '6, 12, 34';
            this.dimAlpha = 0.80;
            this.effects.push({ type: 'magicCircle', x: cx, y: cy + 72, rx: 102, ry: 26, color: '#7dd3fc', start: now, duration: 720 });
            this.spawnParticles(cx, cy + 40, 26, { colors: ['#ffffff', '#7dd3fc', '#fef08a'], spreadX: 110, spreadY: 60, speedMin: 0.8, speedVar: 2.6, vyBias: -2.4, gravity: -0.02, sizeMin: 2, sizeVar: 3.5, shape: 'spark', durMin: 420, durVar: 220 });
        } else if (name.includes('ベギラマ')) {
            this.showBanner(`🌋 ${name}！！`, '#ef4444');
            this.dimColor = '42, 8, 4';
            this.dimAlpha = 0.64;
            this.effects.push({ type: 'magicCircle', x: cx, y: cy + 72, rx: 108, ry: 28, color: '#fb923c', start: now, duration: 780 });
            this.spawnParticles(cx, cy + 55, 28, { colors: ['#fef08a', '#fb923c', '#ef4444'], spreadX: 105, spreadY: 35, speedMin: 0.6, speedVar: 2.2, vyBias: -2.6, gravity: -0.04, sizeMin: 2.5, sizeVar: 4.5, shape: 'glow', durMin: 420, durVar: 200 });
        } else if (name.includes('ギラ') || name.includes('メラ')) {
            this.showBanner(`🔥 ${name}！`, '#fb923c');
            this.dimColor = '30, 10, 6';
            this.dimAlpha = 0.34;
            const sx = target === 'enemy' ? 95 : 300;
            const sy = target === 'enemy' ? 320 : 215;
            this.effects.push({ type: 'starFlare', x: sx, y: sy, size: 54, color: '#fb923c', start: now, duration: 420 });
            this.spawnParticles(sx, sy, 18, { colors: ['#fef08a', '#fb923c', '#ef4444'], spreadX: 40, spreadY: 40, speedMin: 0.8, speedVar: 2.4, gravity: -0.02, sizeMin: 2.5, sizeVar: 4, shape: 'glow', durMin: 340, durVar: 180 });
        } else {
            const hx = target === 'enemy' ? 300 : 95;
            const hy = target === 'enemy' ? 280 : 152;
            if (name) this.showBanner(`✨ ${name}！`, '#4ade80');
            this.dimColor = '6, 28, 22';
            this.dimAlpha = 0.30;
            this.effects.push({ type: 'magicCircle', x: hx, y: hy, rx: target === 'enemy' ? 92 : 66, ry: target === 'enemy' ? 24 : 18, color: '#4ade80', start: now, duration: 720 });
            this.spawnParticles(hx, hy - 10, 18, { colors: ['#4ade80', '#bbf7d0', '#fef08a'], spreadX: 80, spreadY: 35, speedMin: 0.5, speedVar: 1.5, vyBias: -2.0, gravity: -0.02, sizeMin: 2, sizeVar: 3.5, shape: 'star', durMin: 420, durVar: 180 });
        }
    }

    // 2. 呪文エフェクト解放（ギラ・ベギラマ・ギガデイン・ホイミ/ベホイミ/ベホマ）
    playSpell(spellName, target = 'enemy', value = null, isLethal = false) {
        const now = Date.now();
        const cx = target === 'enemy' ? 300 : 165;
        const cy = target === 'enemy' ? 215 : 220;
        const name = spellName || '';

        if (name.includes('デイン')) {
            // ギガデイン：暗雲＋3連フラクタル分岐落雷＋地面帯電
            this.dimColor = '6, 12, 34';
            this.dimAlpha = Math.max(this.dimAlpha, 0.76);
            [0, 110, 220].forEach((delay, idx) => {
                setTimeout(() => {
                    const t2 = Date.now();
                    const ox = (idx - 1) * 34;
                    const bolt = this.buildLightningBolt(cx + ox * 1.3, 0, cx + ox, cy + 62, 50, 4);
                    this.effects.push({ type: 'lightning', bolt, x: cx + ox, y: cy + 62, start: t2, duration: 300 });
                    this.effects.push({ type: 'shockRing', x: cx + ox, y: cy + 62, maxR: 120, color: '125, 211, 252', start: t2, duration: 340 });
                    this.flashAlpha = idx === 2 ? 0.78 : 0.42;
                    this.flashColor = '210, 240, 255';
                    this.shakeUntil = t2 + 280;
                    this.shakeMag = idx === 2 ? 12 : 7;
                    this.spawnParticles(cx + ox, cy + 30, 22, { colors: ['#ffffff', '#fef08a', '#38bdf8', '#bae6fd'], speedMin: 3, speedVar: 7.0, gravity: 0.04, sizeMin: 2, sizeVar: 3.5, shape: 'spark' });
                    if (idx === 2) this.triggerEnemyHit(value, true, isLethal);
                }, delay);
            });
        } else if (name.includes('ベギラマ')) {
            // ベギラマ：炎の魔法陣＋3重螺旋の大炎上
            this.dimColor = '42, 8, 4';
            this.dimAlpha = Math.max(this.dimAlpha, 0.62);
            this.effects.push({ type: 'fireVortex', x: cx, y: cy + 70, start: now, duration: 720 });
            this.shakeUntil = now + 520;
            this.shakeMag = 9;
            this.flashAlpha = 0.44;
            this.flashColor = '255, 110, 40';
            this.spawnParticles(cx, cy + 35, 58, { colors: ['#fef08a', '#fb923c', '#ef4444', '#ffedd5'], spreadX: 110, spreadY: 55, speedMin: 1.5, speedVar: 5, vyBias: -4.0, gravity: -0.06, sizeMin: 3, sizeVar: 5.5, shape: 'glow', delayMax: 200 });
            if (target === 'enemy') this.triggerEnemyHit(value, true, isLethal);
            else if (value !== null) this.spawnPopup(value, 'player', 'damage');
        } else if (name.includes('ギラ') || name.includes('メラ')) {
            // ギラ：閃熱火球＋火柱炸裂
            if (target === 'enemy') {
                this.effects.push({ type: 'fireball', sx: 95, sy: 340, ex: cx, ey: cy, start: now, duration: 170 });
                setTimeout(() => {
                    const t2 = Date.now();
                    this.shakeUntil = t2 + 240;
                    this.shakeMag = 7;
                    this.flashAlpha = 0.36;
                    this.flashColor = '255, 160, 60';
                    this.effects.push({ type: 'firePillar', x: cx, y: cy + 55, w: 86, h: 190, start: t2, duration: 500 });
                    this.effects.push({ type: 'shockRing', x: cx, y: cy + 20, maxR: 98, color: '251, 146, 60', start: t2, duration: 360 });
                    this.spawnParticles(cx, cy + 10, 34, { colors: ['#fef08a', '#fb923c', '#ef4444', '#ffffff'], speedMin: 2, speedVar: 5.8, vyBias: -2.4, gravity: -0.04, sizeMin: 3, sizeVar: 5, shape: 'glow' });
                    this.triggerEnemyHit(value, false, isLethal);
                }, 150);
            } else {
                this.effects.push({ type: 'firePillar', x: 96, y: 155, w: 74, h: 145, start: now, duration: 480 });
                this.spawnParticles(96, 110, 26, { colors: ['#fef08a', '#fb923c', '#ef4444'], speedMin: 1.5, speedVar: 4.5, vyBias: -2.0, gravity: -0.04, sizeMin: 2.5, sizeVar: 4.5, shape: 'glow' });
                if (value !== null) this.spawnPopup(value, 'player', 'damage');
            }
        } else {
            // ホイミ・ベホイミ・ベホマ・アイテム回復：光の柱＋螺旋光粒
            const hx = target === 'enemy' ? 300 : 95;
            const hy = target === 'enemy' ? 280 : 152;
            if (name && !this.banner) this.showBanner(`✨ ${name}！`, '#4ade80');
            this.dimColor = '6, 28, 22';
            this.dimAlpha = Math.max(this.dimAlpha, 0.28);
            this.effects.push({ type: 'magicCircle', x: hx, y: hy, rx: target === 'enemy' ? 92 : 66, ry: target === 'enemy' ? 24 : 18, color: '#4ade80', start: now, duration: 820 });
            this.effects.push({ type: 'healBeam', x: hx, y: hy, w: target === 'enemy' ? 120 : 92, h: target === 'enemy' ? 230 : 155, start: now + 20, duration: 760 });
            this.spawnParticles(hx, hy - 15, 36, { colors: ['#4ade80', '#bbf7d0', '#fef08a', '#ffffff'], spreadX: 96, spreadY: 45, speedMin: 0.6, speedVar: 1.8, vyBias: -3.0, gravity: -0.02, sizeMin: 2.5, sizeVar: 4, shape: 'star', delayMax: 240 });
            if (value !== null) this.spawnPopup(value, target, 'heal');
        }
    }

    // 3a. 敵の予備動作（「引き」のタメ・ブレス吸い込み）
    playEnemyWindup(isBreath = false, label = '') {
        const now = Date.now();
        this.enemy.lungeAnim = { mode: 'windup', start: now, duration: isBreath ? 520 : 380 };
        if (label) this.showBanner(label, isBreath ? '#f43f5e' : '#fca5a5');
        if (isBreath) {
            this.dimColor = '48, 6, 8';
            this.dimAlpha = 0.44;
            this.spawnParticles(300, 215, 22, { colors: ['#fef08a', '#fb923c', '#ef4444'], spreadX: 80, spreadY: 60, speedMin: 0.5, speedVar: 2.0, gravity: -0.02, sizeMin: 2.5, sizeVar: 4.5, shape: 'glow', durMin: 360, durVar: 180 });
        }
    }

    // 3b. 敵の突進・衝突（解放フェーズ）
    playEnemyStrike(damage, isBreath = false) {
        const now = Date.now();
        this.enemy.lungeAnim = { mode: 'strike', start: now, duration: 440 };

        if (isBreath) {
            this.dimColor = '48, 6, 8';
            this.dimAlpha = 0.56;
            this.shakeUntil = now + 480;
            this.shakeMag = 10;
            this.flashAlpha = 0.54;
            this.flashColor = '255, 65, 35';
            this.effects.push({ type: 'breathWave', sx: 300, sy: 215, start: now, duration: 560 });
            this.spawnParticles(300, 220, 52, { colors: ['#fef08a', '#fb923c', '#ef4444', '#dc2626'], angleBase: Math.PI / 2, angleSpread: 1.5, speedMin: 3.2, speedVar: 7.2, gravity: 0.05, sizeMin: 4, sizeVar: 7.5, shape: 'glow', delayMax: 160 });
        } else {
            this.shakeUntil = now + 280;
            this.shakeMag = damage >= 20 ? 10 : 7;
            this.flashAlpha = 0.44;
            this.flashColor = '255, 34, 34';
        }
        if (damage !== undefined && damage !== null) {
            this.spawnPopup(damage, 'player', 'damage');
        }
    }

    // 単体呼び出し互換（引き→突進を一括実行）
    playEnemyLunge(damage, isBreath = false, label = '') {
        this.playEnemyWindup(isBreath, label);
        this.playEnemyStrike(damage, isBreath);
    }

    // 4. 敵撃破の白光分解消滅
    playDefeat(enemyName) {
        const now = Date.now();
        this.enemy.dissolveStart = now;
        this.enemy.dissolve = 0.001;
        this.flashAlpha = 0.58;
        this.flashColor = '255, 255, 255';
        if (enemyName) this.showBanner(`✨ ${enemyName}を たおした！`, '#c084fc');
        this.spawnParticles(300, 210, 62, { colors: ['#ffffff', '#e9d5ff', '#a855f7', '#fde047'], spreadX: 120, spreadY: 120, speedMin: 0.8, speedVar: 3.4, vyBias: -2.2, gravity: -0.03, sizeMin: 2, sizeVar: 4.2, shape: 'star', delayMax: 420 });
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
                // 後ろにグッと引いて緊張を溜める
                const k = Math.min(1, p);
                lungeScale = -0.11 * Math.sin(k * Math.PI * 0.5);
                lungeY = -12 * Math.sin(k * Math.PI * 0.5);
                if (p >= 1.4) e.lungeAnim = null;
            } else if (e.lungeAnim.mode === 'strike') {
                // 手前へドスンと突進してから戻る
                if (p >= 1) {
                    e.lungeAnim = null;
                } else if (p < 0.35) {
                    const k = p / 0.35;
                    lungeScale = -0.08 + 0.40 * Math.sin(k * Math.PI * 0.5);
                    lungeY = -10 + 42 * Math.sin(k * Math.PI * 0.5);
                } else {
                    const k = (p - 0.35) / 0.65;
                    lungeScale = 0.32 * (1 - k);
                    lungeY = 32 * (1 - k);
                }
            } else {
                if (p >= 1) {
                    e.lungeAnim = null;
                } else if (p < 0.28) {
                    const k = p / 0.28;
                    lungeScale = -0.09 * Math.sin(k * Math.PI * 0.5);
                    lungeY = -9 * k;
                } else if (p < 0.64) {
                    const k = (p - 0.28) / 0.36;
                    lungeScale = -0.09 + 0.38 * Math.sin(k * Math.PI * 0.5);
                    lungeY = -9 + 34 * k;
                } else {
                    const k = (p - 0.64) / 0.36;
                    lungeScale = 0.29 * (1 - k);
                    lungeY = 25 * (1 - k);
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
        if (this.dimAlpha > 0.01) {
            ctx.fillStyle = `rgba(${this.dimColor}, ${this.dimAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, width, height);
            this.dimAlpha *= 0.94;
        }
    }

    renderEffects(ctx, now) {
        // 1. 加算発光エフェクト群
        this.effects = this.effects.filter(e => (now - e.start) < e.duration);
        for (const e of this.effects) {
            if (now < e.start) continue;
            const p = Math.min(1, (now - e.start) / e.duration);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';

            if (e.type === 'crescent') {
                ctx.translate(e.x, e.y);
                ctx.rotate(e.angle);
                const sweep = Math.min(1, p * 2.2);
                const fade = 1 - p;
                const a0 = -Math.PI * 0.65;
                const a1 = a0 + Math.PI * 1.25 * sweep;
                const drawArc = (thickness, color, alpha) => {
                    ctx.globalAlpha = alpha * fade;
                    ctx.fillStyle = color;
                    ctx.beginPath();
                    ctx.arc(0, 0, e.radius, a0, a1, false);
                    ctx.arc(-thickness * 0.45, 0, Math.max(8, e.radius - thickness), a1, a0, true);
                    ctx.closePath();
                    ctx.fill();
                };
                drawArc(26, e.colorOuter, 0.55);
                drawArc(14, e.colorOuter, 0.85);
                drawArc(6, e.colorInner, 1.0);
            } else if (e.type === 'shockRing') {
                const r = 10 + (1 - Math.pow(1 - p, 3)) * e.maxR;
                ctx.strokeStyle = `rgba(${e.color}, ${(1 - p) * 0.9})`;
                ctx.lineWidth = 6 * (1 - p) + 1;
                ctx.beginPath();
                ctx.ellipse(e.x, e.y, r, r * 0.42, 0, 0, Math.PI * 2);
                ctx.stroke();
            } else if (e.type === 'starFlare') {
                const s = e.size * Math.sin(p * Math.PI);
                ctx.globalAlpha = 1 - p;
                ctx.fillStyle = e.color;
                for (let rot = 0; rot < 2; rot++) {
                    ctx.save();
                    ctx.translate(e.x, e.y);
                    ctx.rotate(rot * Math.PI / 4);
                    ctx.beginPath();
                    ctx.moveTo(0, -s); ctx.lineTo(s * 0.14, -s * 0.14);
                    ctx.lineTo(s, 0); ctx.lineTo(s * 0.14, s * 0.14);
                    ctx.lineTo(0, s); ctx.lineTo(-s * 0.14, s * 0.14);
                    ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.14, -s * 0.14);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                }
            } else if (e.type === 'speedlines') {
                ctx.globalAlpha = (1 - p) * 0.72;
                ctx.strokeStyle = `rgba(${e.color}, 0.85)`;
                for (let i = 0; i < 28; i++) {
                    const ang = (i / 28) * Math.PI * 2 + p * 0.2;
                    const rIn = 85 + (i % 3) * 28;
                    ctx.lineWidth = 1.5 + (i % 2);
                    ctx.beginPath();
                    ctx.moveTo(e.x + Math.cos(ang) * rIn, e.y + Math.sin(ang) * rIn);
                    ctx.lineTo(e.x + Math.cos(ang) * 340, e.y + Math.sin(ang) * 340);
                    ctx.stroke();
                }
            } else if (e.type === 'fireball') {
                const x = e.sx + (e.ex - e.sx) * p;
                const y = e.sy + (e.ey - e.sy) * p - Math.sin(p * Math.PI) * 36;
                const g = ctx.createRadialGradient(x, y, 2, x, y, 36);
                g.addColorStop(0, '#ffffff');
                g.addColorStop(0.35, '#fde047');
                g.addColorStop(0.7, '#f97316');
                g.addColorStop(1, 'rgba(220, 38, 38, 0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(x, y, 36, 0, Math.PI * 2); ctx.fill();
            } else if (e.type === 'firePillar') {
                const fade = 1 - p;
                const curH = e.h * Math.min(1, p * 3.2);
                const g = ctx.createLinearGradient(e.x, e.y, e.x, e.y - curH);
                g.addColorStop(0, `rgba(255, 240, 150, ${fade * 0.95})`);
                g.addColorStop(0.45, `rgba(251, 146, 60, ${fade * 0.8})`);
                g.addColorStop(1, 'rgba(220, 38, 38, 0)');
                ctx.fillStyle = g;
                const w = e.w * (0.7 + Math.sin(p * Math.PI) * 0.5);
                ctx.beginPath();
                ctx.ellipse(e.x, e.y - curH * 0.45, w * 0.5, curH * 0.55, 0, 0, Math.PI * 2);
                ctx.fill();
            } else if (e.type === 'fireVortex') {
                const fade = 1 - Math.pow(p, 1.8);
                for (let ring = 0; ring < 7; ring++) {
                    const ry = e.y - ring * 34 - p * 45;
                    const rx = 86 - ring * 5 + Math.sin(now * 0.02 + ring) * 12;
                    ctx.strokeStyle = ring % 2 === 0
                        ? `rgba(254, 240, 138, ${fade * 0.85})`
                        : `rgba(239, 68, 68, ${fade * 0.8})`;
                    ctx.lineWidth = 8 * fade + 2;
                    ctx.beginPath();
                    ctx.ellipse(e.x + Math.sin(now * 0.015 + ring) * 10, ry, Math.max(10, rx), 18, 0, 0, Math.PI * 2);
                    ctx.stroke();
                }
                const core = ctx.createRadialGradient(e.x, e.y - 75, 10, e.x, e.y - 75, 130);
                core.addColorStop(0, `rgba(255, 245, 180, ${fade * 0.75})`);
                core.addColorStop(0.55, `rgba(249, 115, 22, ${fade * 0.45})`);
                core.addColorStop(1, 'rgba(220, 38, 38, 0)');
                ctx.fillStyle = core;
                ctx.beginPath(); ctx.arc(e.x, e.y - 75, 130, 0, Math.PI * 2); ctx.fill();
            } else if (e.type === 'lightning') {
                const fade = 1 - p;
                const drawBolt = (width, color, alpha) => {
                    ctx.globalAlpha = alpha * fade;
                    ctx.strokeStyle = color;
                    ctx.lineWidth = width;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    for (const [ax, ay, bx, by] of e.bolt.main) {
                        ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
                    }
                    ctx.stroke();
                    ctx.lineWidth = width * 0.55;
                    ctx.beginPath();
                    for (const [ax, ay, mx, my, bx, by] of e.bolt.branches) {
                        ctx.moveTo(ax, ay); ctx.lineTo(mx, my); ctx.lineTo(bx, by);
                    }
                    ctx.stroke();
                };
                drawBolt(12, '#38bdf8', 0.45);
                drawBolt(6, '#bae6fd', 0.85);
                drawBolt(2.5, '#ffffff', 1.0);
            } else if (e.type === 'magicCircle') {
                const fade = p < 0.2 ? p / 0.2 : (1 - p) / 0.8;
                ctx.globalAlpha = Math.max(0, fade * 0.92);
                ctx.translate(e.x, e.y);
                ctx.scale(1, e.ry / e.rx);
                ctx.rotate(p * Math.PI * 1.4);
                ctx.strokeStyle = e.color;
                ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(0, 0, e.rx, 0, Math.PI * 2); ctx.stroke();
                ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(0, 0, e.rx * 0.82, 0, Math.PI * 2); ctx.stroke();
                for (let tri = 0; tri < 2; tri++) {
                    ctx.beginPath();
                    for (let k = 0; k < 3; k++) {
                        const a = (k * 2 * Math.PI / 3) + (tri * Math.PI / 3);
                        const px = Math.cos(a) * e.rx * 0.82;
                        const py = Math.sin(a) * e.rx * 0.82;
                        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                    }
                    ctx.closePath();
                    ctx.stroke();
                }
            } else if (e.type === 'healBeam') {
                const fade = p < 0.25 ? p / 0.25 : (1 - p) / 0.75;
                const g = ctx.createLinearGradient(e.x, e.y, e.x, e.y - e.h);
                g.addColorStop(0, `rgba(74, 222, 128, ${fade * 0.55})`);
                g.addColorStop(0.5, `rgba(187, 247, 208, ${fade * 0.35})`);
                g.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = g;
                ctx.fillRect(e.x - e.w / 2, e.y - e.h, e.w, e.h);
            } else if (e.type === 'breathWave') {
                const fade = 1 - Math.pow(p, 1.5);
                const y = e.sy + p * 230;
                const r = 30 + p * 240;
                const g = ctx.createRadialGradient(e.sx, y, 8, e.sx, y, r);
                g.addColorStop(0, `rgba(255, 250, 200, ${fade * 0.92})`);
                g.addColorStop(0.4, `rgba(251, 146, 60, ${fade * 0.78})`);
                g.addColorStop(0.75, `rgba(220, 38, 38, ${fade * 0.55})`);
                g.addColorStop(1, 'rgba(153, 27, 27, 0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(e.sx, y, r, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        }

        // 2. パーティクル（加算発光）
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

        // 3. ダメージ・回復数値ポップアップ
        this.popups = this.popups.filter(pop => (now - pop.start) < pop.duration);
        for (const pop of this.popups) {
            const p = (now - pop.start) / pop.duration;
            pop.y += pop.vy;
            pop.vy = Math.min(2.2, pop.vy + 0.34);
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

    renderFlashAndBanner(ctx, width, height, now) {
        if (this.flashAlpha > 0.01) {
            ctx.fillStyle = `rgba(${this.flashColor}, ${this.flashAlpha.toFixed(3)})`;
            ctx.fillRect(0, 0, width, height);
            this.flashAlpha *= 0.80;
        }

        if (this.banner) {
            const b = this.banner;
            const elapsed = now - b.start;
            if (elapsed >= b.duration) {
                this.banner = null;
                return;
            }
            const alpha = elapsed < 140 ? elapsed / 140 : (elapsed > b.duration - 240 ? (b.duration - elapsed) / 240 : 1);
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
            const by = 326;
            const g = ctx.createLinearGradient(50, by, width - 50, by);
            g.addColorStop(0, 'rgba(10, 12, 20, 0)');
            g.addColorStop(0.18, 'rgba(10, 12, 20, 0.88)');
            g.addColorStop(0.82, 'rgba(10, 12, 20, 0.88)');
            g.addColorStop(1, 'rgba(10, 12, 20, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(50, by, width - 100, 30);
            ctx.fillStyle = b.accent;
            ctx.fillRect(100, by, width - 200, 2);
            ctx.fillRect(100, by + 28, width - 200, 2);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 14px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(b.text, width / 2, by + 20);
            ctx.restore();
        }
    }
}
