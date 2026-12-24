// HD16 (DQ11S 2Dモード級) 多層レイヤー描画エンジン (v3.0.0)
// 既存の32x32論理グリッド・当たり判定・NPC/ポータル/セーブデータと100%互換を維持しつつ、
// 対象エリアを16bit本格ドット絵・自然境界石畳・Yソート・黒余白ゼロカメラで描画する。

class HD16Renderer {
    constructor() {
        this.images = {};
        this.loading = false;
        this.groundCache = {};
        this.ASSET_LIST = {
            grass: 'assets/hd16/grass.png',
            cobble: 'assets/hd16/cobble.png',
            inn: 'assets/hd16/inn.png',
            weapon: 'assets/hd16/weapon.png',
            tool_shop: 'assets/hd16/tool_shop.png',
            fountain: 'assets/hd16/fountain.png',
            tree: 'assets/hd16/tree.png',
            lamp: 'assets/hd16/lamp.png',
            hero: 'assets/hd16/hero.png',
            villager: 'assets/hd16/villager.png',
            innkeeper: 'assets/hd16/innkeeper.png',
            merchant: 'assets/hd16/merchant.png'
        };

        // エリア別のHD16シーン定義（Phase 1: マイラの町）
        this.SCENES = {
            town: {
                baseTile: 'grass',
                // 乱張り石畳を自然境界（丸石ギザギザ）で敷く矩形エリア（タイル単位）
                cobbleRects: [
                    { x: 4.0, y: 6.5, w: 3.0, h: 2.5 },   // 宿屋前アプローチ
                    { x: 13.0, y: 6.5, w: 3.0, h: 2.5 },  // 武器屋前アプローチ
                    { x: 4.0, y: 16.2, w: 3.5, h: 2.2 },  // 道具屋前アプローチ
                    { x: 3.5, y: 8.2, w: 13.0, h: 6.2 },  // 中央噴水広場＆メイン通り
                    { x: 8.5, y: 14.0, w: 3.0, h: 7.5 },  // 南入口大通り
                    { x: 5.5, y: 14.0, w: 3.5, h: 3.5 },  // 道具屋連絡路
                ],
                // 花クラスター装飾（タイル座標中心）
                flowers: [
                    [2.8, 7.6], [8.2, 7.8], [11.8, 7.8], [17.0, 7.6],
                    [2.8, 13.8], [16.8, 13.8], [12.5, 16.5], [15.5, 16.5],
                    [7.5, 19.2], [12.5, 19.2]
                ],
                // マルチタイル建築・噴水・大木・街灯（タイル座標ベースで配置）
                props: [
                    // 3棟の店舗建築（真正面16bitドット絵）
                    { img: 'inn', x: 2.75, y: 2.55, w: 5.5, h: 4.16, footOffset: 0.18, shadowRx: 0.44, shadowRy: 11 },
                    { img: 'weapon', x: 11.8, y: 2.7, w: 5.38, h: 4.0, footOffset: 0.18, shadowRx: 0.44, shadowRy: 11 },
                    { img: 'tool_shop', x: 2.8, y: 12.6, w: 5.38, h: 4.18, footOffset: 0.18, shadowRx: 0.44, shadowRy: 11 },
                    // 中央噴水
                    { img: 'fountain', x: 8.38, y: 9.35, w: 3.25, h: 3.12, footOffset: 0.15, shadowRx: 0.45, shadowRy: 12, isFountain: true },
                    // 鍛鉄街灯（ローカル暖色グロー付き）
                    { img: 'lamp', x: 7.3, y: 8.1, w: 0.55, h: 1.75, footOffset: 0.08, shadowRx: 0.35, shadowRy: 5, isLamp: true },
                    { img: 'lamp', x: 12.15, y: 8.1, w: 0.55, h: 1.75, footOffset: 0.08, shadowRx: 0.35, shadowRy: 5, isLamp: true },
                    { img: 'lamp', x: 7.8, y: 17.4, w: 0.55, h: 1.75, footOffset: 0.08, shadowRx: 0.35, shadowRy: 5, isLamp: true },
                    { img: 'lamp', x: 11.65, y: 17.4, w: 0.55, h: 1.75, footOffset: 0.08, shadowRx: 0.35, shadowRy: 5, isLamp: true },
                    // 外周を豊かに囲む大木群（黒余白ゼロ＆森の城下町感）
                    { img: 'tree', x: -0.2, y: 0.2, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 8.5, y: 0.5, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 17.2, y: 0.2, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: -0.3, y: 4.5, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 17.3, y: 4.5, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: -0.3, y: 8.8, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 17.3, y: 8.8, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: -0.3, y: 13.8, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 17.3, y: 13.8, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 14.0, y: 14.6, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 0.4, y: 18.2, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 3.6, y: 18.7, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 13.4, y: 18.7, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 },
                    { img: 'tree', x: 16.6, y: 18.2, w: 3.0, h: 3.03, footOffset: 0.22, shadowRx: 0.42, shadowRy: 13 }
                ]
            }
        };
    }

    hasScene(mapId) {
        return Boolean(this.SCENES[mapId]);
    }

    ensureLoaded() {
        if (this.loading) return;
        this.loading = true;
        for (const [key, src] of Object.entries(this.ASSET_LIST)) {
            const img = new Image();
            img.decoding = 'async';
            img.src = src;
            this.images[key] = img;
        }
    }

    isReady() {
        this.ensureLoaded();
        for (const key of Object.keys(this.ASSET_LIST)) {
            const img = this.images[key];
            if (!img || !img.complete || img.naturalWidth === 0) return false;
        }
        return true;
    }

    getNpcSpriteKey(npc) {
        if (npc.id === 'innkeeper' || npc.isInn) return 'innkeeper';
        if (npc.id === 'weapon_shop1' || npc.sprite === 'oldman') return 'merchant';
        return 'villager';
    }

    buildGroundCanvas(map, scene, tw) {
        const cacheKey = `${map.id}_${map.width}x${map.height}`;
        if (this.groundCache[cacheKey]) return this.groundCache[cacheKey];

        const worldW = map.width * tw;
        const worldH = map.height * tw;
        const ground = document.createElement('canvas');
        ground.width = worldW;
        ground.height = worldH;
        const gctx = ground.getContext('2d');

        const baseImg = this.images[scene.baseTile];
        const cobbleImg = this.images.cobble;

        // 1. 全面に16bitシームレス芝生を敷き詰め
        for (let y = 0; y < worldH; y += baseImg.height) {
            for (let x = 0; x < worldW; x += baseImg.width) {
                gctx.drawImage(baseImg, x, y);
            }
        }

        // 2. 乱張り石畳の自然なギザギザ境界をマスク合成
        const mask = document.createElement('canvas');
        mask.width = worldW;
        mask.height = worldH;
        const mctx = mask.getContext('2d');
        mctx.fillStyle = '#ffffff';

        const pxRects = scene.cobbleRects.map(r => ({
            x: r.x * tw,
            y: r.y * tw,
            w: r.w * tw,
            h: r.h * tw
        }));
        for (const r of pxRects) {
            mctx.beginPath();
            mctx.roundRect(r.x, r.y, r.w, r.h, 20);
            mctx.fill();
        }

        // 決定論的シードで境界を丸石風にギザギザなじませる
        let seed = 4242;
        const rand = () => {
            seed = (seed * 16807) % 2147483647;
            return (seed - 1) / 2147483646;
        };
        for (const r of pxRects) {
            for (let i = 0; i < 84; i++) {
                const edge = i % 4;
                let bx, by;
                if (edge === 0) { bx = r.x + rand() * r.w; by = r.y + (rand() - 0.5) * 14; }
                else if (edge === 1) { bx = r.x + rand() * r.w; by = r.y + r.h + (rand() - 0.5) * 14; }
                else if (edge === 2) { bx = r.x + (rand() - 0.5) * 14; by = r.y + rand() * r.h; }
                else { bx = r.x + r.w + (rand() - 0.5) * 14; by = r.y + rand() * r.h; }
                mctx.beginPath();
                mctx.arc(bx, by, 4 + rand() * 7, 0, Math.PI * 2);
                mctx.fill();
            }
        }

        const cobbleLayer = document.createElement('canvas');
        cobbleLayer.width = worldW;
        cobbleLayer.height = worldH;
        const cctx = cobbleLayer.getContext('2d');
        for (let y = 0; y < worldH; y += cobbleImg.height) {
            for (let x = 0; x < worldW; x += cobbleImg.width) {
                cctx.drawImage(cobbleImg, x, y);
            }
        }
        cctx.globalCompositeOperation = 'destination-in';
        cctx.drawImage(mask, 0, 0);

        gctx.save();
        gctx.filter = 'drop-shadow(0px 2px 0px rgba(42, 34, 24, 0.55))';
        gctx.drawImage(cobbleLayer, 0, 0);
        gctx.restore();

        // 3. 広場脇の小さな花クラスター
        for (const [fx, fy] of scene.flowers || []) {
            const px = fx * tw;
            const py = fy * tw;
            gctx.fillStyle = '#246628';
            gctx.beginPath(); gctx.arc(px, py, 11, 0, Math.PI * 2); gctx.fill();
            gctx.fillStyle = '#3da343';
            gctx.beginPath(); gctx.arc(px - 2, py - 2, 8, 0, Math.PI * 2); gctx.fill();
            const cols = ['#ff5e7e', '#ffe066', '#ffffff', '#ff99cc'];
            for (let k = 0; k < 5; k++) {
                const ang = k * 1.25;
                gctx.fillStyle = cols[k % cols.length];
                gctx.fillRect(Math.round(px + Math.cos(ang) * 5) - 1, Math.round(py + Math.sin(ang) * 4) - 1, 3, 3);
            }
        }

        // 南出口の目印マット（外へ出る場所が一目で分かるように）
        for (const p of (map.portals || [])) {
            const px = p.x * tw;
            const py = p.y * tw;
            gctx.fillStyle = 'rgba(255, 224, 130, 0.25)';
            gctx.fillRect(px + 4, py + 12, tw - 8, 12);
            gctx.fillStyle = 'rgba(255, 244, 190, 0.72)';
            gctx.beginPath();
            gctx.moveTo(px + tw / 2, py + tw - 5);
            gctx.lineTo(px + tw / 2 - 6, py + tw - 12);
            gctx.lineTo(px + tw / 2 + 6, py + tw - 12);
            gctx.closePath();
            gctx.fill();
        }

        this.groundCache[cacheKey] = ground;
        return ground;
    }

    renderScene(game, ctx, now) {
        const map = game.currentMap;
        const scene = this.SCENES[map.id];
        if (!scene || !this.isReady()) return false;

        const tw = gfx.tileSize;
        const worldW = map.width * tw;
        const worldH = map.height * tw;

        // 滑らかなカメラ追従＋マップ端クランプ（黒余白ゼロ）
        const dx = game.player.x - game.camera.x;
        const dy = game.player.y - game.camera.y;
        const isMoving = Math.abs(dx) + Math.abs(dy) > 0.03;
        if (Math.abs(dx) < 0.01) game.camera.x = game.player.x;
        else game.camera.x += dx * 0.32;
        if (Math.abs(dy) < 0.01) game.camera.y = game.player.y;
        else game.camera.y += dy * 0.32;

        let camX = Math.round(game.camera.x * tw + tw / 2 - game.canvas.width / 2);
        let camY = Math.round(game.camera.y * tw + tw / 2 - game.canvas.height / 2);
        camX = Math.max(0, Math.min(Math.max(0, worldW - game.canvas.width), camX));
        camY = Math.max(0, Math.min(Math.max(0, worldH - game.canvas.height), camY));

        // レイヤー1 & 2：芝生＋自然な境界の乱張り石畳
        const ground = this.buildGroundCanvas(map, scene, tw);
        ctx.drawImage(ground, -camX, -camY);

        // レイヤー3 & 4：Yソート（建物・噴水・大木・街灯・NPC・勇者を足元Y座標順に前後合成）
        const drawList = [];
        const lamps = [];
        let fountainPos = null;

        for (const prop of scene.props) {
            const px = Math.round(prop.x * tw - camX);
            const py = Math.round(prop.y * tw - camY);
            const pw = Math.round(prop.w * tw);
            const ph = Math.round(prop.h * tw);
            if (px + pw < -32 || px > game.canvas.width + 32 || py + ph < -32 || py > game.canvas.height + 32) continue;

            if (prop.isLamp) lamps.push({ x: px + pw / 2, y: py + 12 });
            if (prop.isFountain) fountainPos = { x: px + pw / 2, y: py + ph * 0.42 };

            const sortY = (prop.y + prop.h - (prop.footOffset || 0.15)) * tw;
            drawList.push({
                sortY,
                draw: () => {
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
                    ctx.beginPath();
                    ctx.ellipse(px + pw / 2, py + ph - 4, pw * (prop.shadowRx || 0.42), prop.shadowRy || 10, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.drawImage(this.images[prop.img], px, py, pw, ph);
                }
            });
        }

        // NPC 描画エントリ＋頭上アイコン収集
        const indicators = [];
        for (const npc of map.npcs) {
            if (!game.isNpcActive(npc)) continue;
            const spriteKey = this.getNpcSpriteKey(npc);
            const im = this.images[spriteKey];
            const nw = im.naturalWidth;
            const nh = im.naturalHeight;
            const footX = Math.round(npc.x * tw + tw / 2 - camX);
            const footY = Math.round((npc.y + 1) * tw - 2 - camY);
            const idle = Math.sin(now * 0.004 + npc.x * 1.3) > 0.72 ? -1 : 0;

            drawList.push({
                sortY: (npc.y + 1) * tw - 2,
                draw: () => {
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
                    ctx.beginPath();
                    ctx.ellipse(footX, footY, 12, 4.5, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.drawImage(im, Math.round(footX - nw / 2), Math.round(footY - nh + idle), nw, nh);
                }
            });

            const dist = Math.abs(npc.x - game.player.x) + Math.abs(npc.y - game.player.y);
            const isNear = dist <= 1;
            let icon = null;
            if (npc.isInn) icon = '💤';
            else if (npc.isShop) icon = '💰';
            else if (isNear) icon = '💬';
            if (icon) {
                indicators.push({ x: Math.round(footX - tw / 2), y: Math.round(footY - nh + 4), icon, isNear });
            }
        }

        // 勇者描画エントリ
        const heroIm = this.images.hero;
        const hw = heroIm.naturalWidth;
        const hh = heroIm.naturalHeight;
        const pFootX = Math.round(game.camera.x * tw + tw / 2 - camX);
        const pFootY = Math.round((game.camera.y + 1) * tw - 2 - camY);
        const walkBounce = isMoving ? -Math.round(Math.sin((Math.abs(dx) + Math.abs(dy)) * Math.PI) * 3) : 0;

        drawList.push({
            sortY: (game.camera.y + 1) * tw - 2,
            draw: () => {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
                ctx.beginPath();
                ctx.ellipse(pFootX, pFootY, 13, 5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.save();
                ctx.translate(pFootX, Math.round(pFootY - hh + walkBounce));
                if (game.player.dir === 'left') {
                    ctx.scale(-1, 1);
                }
                ctx.drawImage(heroIm, Math.round(-hw / 2), 0, hw, hh);
                ctx.restore();
            }
        });

        drawList.sort((a, b) => a.sortY - b.sortY);
        for (const item of drawList) item.draw();

        // レイヤー5：噴水の水しぶき・街灯の暖色グロー・そよ風パーティクル
        const t = now * 0.001;
        if (fountainPos) {
            for (let i = 0; i < 7; i++) {
                const phase = (t * 2.3 + i * 0.63) % 1;
                const sx = fountainPos.x + Math.sin(i * 1.9 + t) * 24;
                const sy = fountainPos.y + 22 - phase * 18;
                ctx.fillStyle = `rgba(225, 250, 255, ${(1 - phase) * 0.85})`;
                ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
            }
        }

        for (const l of lamps) {
            const flicker = Math.sin(t * 7.5 + l.x * 0.1) * 2.5;
            const r = 38 + flicker;
            const grad = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, r);
            grad.addColorStop(0, 'rgba(255, 228, 140, 0.32)');
            grad.addColorStop(1, 'rgba(255, 180, 60, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(l.x, l.y, r, 0, Math.PI * 2);
            ctx.fill();
        }

        // 爽やかな陽光＆舞う花びら
        gfx.drawMapAtmosphere(ctx, map.id, game.canvas.width, game.canvas.height, pFootX, pFootY, now);

        // NPC頭上吹き出し（探索時のみ）
        if (game.state === 'EXPLORE') {
            for (const ind of indicators) {
                gfx.drawNpcIndicator(ctx, ind.x, ind.y, ind.icon, ind.isNear, now);
            }
        }

        return true;
    }
}

const hd16 = new HD16Renderer();
