// HD16 (DQ11S 2Dモード級) 多層レイヤー描画エンジン (v3.2.0)
// 既存の32x32論理グリッド・当たり判定・NPC/ポータル/セーブデータと100%互換を維持しつつ、
// 対象エリアを16bit本格ドット絵・2.5Dくぐり抜けアーチ・座りキャラ分離合成・黒余白ゼロカメラで描画する。

class HD16Renderer {
    constructor() {
        this.images = {};
        this.loadedKeys = new Set();
        this.groundCache = {};
        this.ASSET_LIST = {
            // Phase 1: マイラの町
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
            merchant: 'assets/hd16/merchant.png',
            // Phase 2-A: ラダトーム城（案1ビジュアル設計図準拠・21x28パーツ分離構築）
            castle_floor: 'assets/hd16/castle_floor.png',
            castle_carpet: 'assets/hd16/castle_carpet.png',
            castle_wall: 'assets/hd16/castle_wall.png',
            castle_wall_plain: 'assets/hd16/castle_wall_plain.png',
            castle_wall_top: 'assets/hd16/castle_wall_top.png',
            wood_floor: 'assets/hd16/wood_floor.png',
            castle_wall_arch: 'assets/hd16/castle_wall_arch.png',
            castle_south_gate: 'assets/hd16/castle_south_gate.png',
            wall_torch: 'assets/hd16/wall_torch.png',
            library_table_set: 'assets/hd16/library_table_set.png',
            weapon_rack: 'assets/hd16/weapon_rack.png',
            armory_table: 'assets/hd16/armory_table.png',
            brazier_bowl: 'assets/hd16/brazier_bowl.png',
            armor_stand: 'assets/hd16/armor_stand.png',
            pillar: 'assets/hd16/pillar.png',
            throne: 'assets/hd16/throne.png',
            tapestry: 'assets/hd16/tapestry.png',
            bookshelf: 'assets/hd16/bookshelf.png',
            king: 'assets/hd16/king.png',
            king_seated: 'assets/hd16/king_seated.png',
            scholar_seated: 'assets/hd16/scholar_seated.png',
            soldier: 'assets/hd16/soldier.png',
            minister: 'assets/hd16/minister.png'
        };

        // エリア別のHD16シーン定義
        this.SCENES = {
            // Phase 1: マイラの町 (20x22)
            town: {
                kind: 'town',
                baseTile: 'grass',
                requiredAssets: [
                    'grass', 'cobble', 'inn', 'weapon', 'tool_shop', 'fountain',
                    'tree', 'lamp', 'hero', 'villager', 'innkeeper', 'merchant'
                ],
                cobbleRects: [
                    { x: 4.0, y: 6.5, w: 3.0, h: 2.5 },
                    { x: 13.0, y: 6.5, w: 3.0, h: 2.5 },
                    { x: 4.0, y: 16.2, w: 3.5, h: 2.2 },
                    { x: 3.5, y: 8.2, w: 13.0, h: 6.2 },
                    { x: 8.5, y: 14.0, w: 3.0, h: 7.5 },
                    { x: 5.5, y: 14.0, w: 3.5, h: 3.5 },
                ],
                flowers: [
                    [2.8, 7.6], [8.2, 7.8], [11.8, 7.8], [17.0, 7.6],
                    [2.8, 13.8], [16.8, 13.8], [12.5, 16.5], [15.5, 16.5],
                    [7.5, 19.2], [12.5, 19.2]
                ],
                props: [
                    { img: 'inn', x: 2.75, y: 2.55, w: 5.5, h: 4.16, footOffset: 0.18, shadowRx: 0.44, shadowRy: 11 },
                    { img: 'weapon', x: 11.8, y: 2.7, w: 5.38, h: 4.0, footOffset: 0.18, shadowRx: 0.44, shadowRy: 11 },
                    { img: 'tool_shop', x: 2.8, y: 12.6, w: 5.38, h: 4.18, footOffset: 0.18, shadowRx: 0.44, shadowRy: 11 },
                    { img: 'fountain', x: 8.38, y: 9.35, w: 3.25, h: 3.12, footOffset: 0.15, shadowRx: 0.45, shadowRy: 12, isFountain: true },
                    { img: 'lamp', x: 7.3, y: 8.1, w: 0.55, h: 1.75, footOffset: 0.08, shadowRx: 0.35, shadowRy: 5, isLamp: true },
                    { img: 'lamp', x: 12.15, y: 8.1, w: 0.55, h: 1.75, footOffset: 0.08, shadowRx: 0.35, shadowRy: 5, isLamp: true },
                    { img: 'lamp', x: 7.8, y: 17.4, w: 0.55, h: 1.75, footOffset: 0.08, shadowRx: 0.35, shadowRy: 5, isLamp: true },
                    { img: 'lamp', x: 11.65, y: 17.4, w: 0.55, h: 1.75, footOffset: 0.08, shadowRx: 0.35, shadowRy: 5, isLamp: true },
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
            },

            // Phase 2-A: ラダトーム城 (21x28・ちょうど3:4・案1完成イメージ準拠・パーツ分離＆2.5Dアーチ)
            castle: {
                kind: 'castle',
                baseTile: 'castle_floor',
                carpetTile: 'castle_carpet',
                wallTile: 'castle_wall',
                wallPlainTile: 'castle_wall_plain',
                wallTopTile: 'castle_wall_top',
                woodTile: 'wood_floor',
                cobbleTile: 'cobble',
                requiredAssets: [
                    'castle_floor', 'castle_carpet', 'castle_wall', 'castle_wall_plain', 'castle_wall_top',
                    'wood_floor', 'cobble', 'castle_wall_arch', 'castle_south_gate', 'wall_torch',
                    'library_table_set', 'weapon_rack', 'armory_table', 'brazier_bowl', 'armor_stand',
                    'pillar', 'throne', 'tapestry', 'bookshelf',
                    'hero', 'king', 'king_seated', 'scholar_seated', 'soldier', 'minister'
                ],
                // 案1どおりの十字カーペット（縦：玉座階段から南大門敷居まで／横：玉座の間を東西貫通）
                carpetRects: [
                    { x: 9.0, y: 4.5, w: 3.0, h: 20.6 },
                    { x: 1.0, y: 6.2, w: 19.0, h: 1.6 }
                ],
                // 北壁ステンドグラス4連（左2・右2）→ 斜めゴッドレイ＋床の窓型ハイライト
                stainedGlassX: [3.5, 6.5, 14.5, 17.5],
                // エントランス仕切り壁②の小ステンドグラス2枚
                lowerGlassX: [4.5, 16.5],
                // 座りキャラの個別配置定義（家具と分離・呼吸＆会話反応＆立ち上がり切替対応）
                seatedNpcConfigs: {
                    king: {
                        spriteKey: 'king_seated',
                        // throne (x:8.77, y:1.50, w:3.46, h:4.0) の座面中央へピタッと配置
                        anchorX: 10.5,
                        topY: 2.70,
                        sortY: 5.28,
                        clipBottomRatio: 1.0
                    },
                    scholar: {
                        spriteKey: 'scholar_seated',
                        // library_table_set (x:2.50, y:13.25, w:4.00, h:2.53) の奥の椅子へ配置（下28%を机天板奥へクリップ）
                        anchorX: 4.5,
                        topY: 13.31,
                        sortY: 14.78,
                        clipBottomRatio: 0.72
                    }
                },
                props: [
                    // === 帯①：北壁・玉座の間 (y=0..8) ===
                    // 北壁タペストリー（中央玉座脇2枚＋両翼2枚）
                    { img: 'tapestry', x: 8.15, y: 0.72, w: 0.95, h: 1.54, sortYOverride: 3.01, noShadow: true },
                    { img: 'tapestry', x: 11.90, y: 0.72, w: 0.95, h: 1.54, sortYOverride: 3.01, noShadow: true },
                    { img: 'tapestry', x: 1.35, y: 0.72, w: 0.95, h: 1.54, sortYOverride: 3.01, noShadow: true },
                    { img: 'tapestry', x: 18.70, y: 0.72, w: 0.95, h: 1.54, sortYOverride: 3.01, noShadow: true },
                    // 北壁掛けたいまつ（4基）
                    { img: 'wall_torch', x: 7.72, y: 1.45, w: 0.38, h: 0.94, sortYOverride: 3.02, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 12.90, y: 1.45, w: 0.38, h: 0.94, sortYOverride: 3.02, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 2.38, y: 1.45, w: 0.38, h: 0.94, sortYOverride: 3.02, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 18.24, y: 1.45, w: 0.38, h: 0.94, sortYOverride: 3.02, noShadow: true, isTorch: true },

                    // 中央玉座＋大理石2段ステップ（空の玉座・上に分離スプライト king_seated が座る！）
                    { img: 'throne', x: 8.77, y: 1.50, w: 3.46, h: 4.00, sortYOverride: 5.20, shadowRx: 0.44, shadowRy: 8 },

                    // 玉座の間：案1プロポーションの低め大理石柱（高さ2.25タイル・計8本）
                    { img: 'pillar', x: 3.14, y: 2.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 6.14, y: 2.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 14.14, y: 2.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 17.14, y: 2.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 3.14, y: 5.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 6.14, y: 5.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 14.14, y: 5.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 17.14, y: 5.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },

                    // 案1の低め石鉢かがり火（柱の脇に低く上品に配置・6基）
                    { img: 'brazier_bowl', x: 1.95, y: 3.85, w: 1.05, h: 1.05, footOffset: 0.12, shadowRx: 0.44, shadowRy: 5, isBrazier: true },
                    { img: 'brazier_bowl', x: 4.95, y: 3.85, w: 1.05, h: 1.05, footOffset: 0.12, shadowRx: 0.44, shadowRy: 5, isBrazier: true },
                    { img: 'brazier_bowl', x: 15.00, y: 3.85, w: 1.05, h: 1.05, footOffset: 0.12, shadowRx: 0.44, shadowRy: 5, isBrazier: true },
                    { img: 'brazier_bowl', x: 18.00, y: 3.85, w: 1.05, h: 1.05, footOffset: 0.12, shadowRx: 0.44, shadowRy: 5, isBrazier: true },
                    { img: 'brazier_bowl', x: 1.95, y: 6.85, w: 1.05, h: 1.05, footOffset: 0.12, shadowRx: 0.44, shadowRy: 5, isBrazier: true },
                    { img: 'brazier_bowl', x: 18.00, y: 6.85, w: 1.05, h: 1.05, footOffset: 0.12, shadowRx: 0.44, shadowRy: 5, isBrazier: true },

                    // === 帯②：仕切り壁①の内接石アーチ（壁高さ2.375タイルと完全一致・2.5Dくぐり抜け！） ===
                    { img: 'castle_wall_arch', x: 8.0, y: 8.625, w: 5.0, h: 2.375, sortYOverride: 11.02, noShadow: true },
                    { img: 'wall_torch', x: 8.42, y: 9.52, w: 0.38, h: 0.94, sortYOverride: 11.06, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 12.20, y: 9.52, w: 0.38, h: 0.94, sortYOverride: 11.06, noShadow: true, isTorch: true },

                    // === 帯③：西の王立書庫 (x=1..7, y=11..17・7x7広々回遊) ===
                    // 北仕切り壁に密着した本棚3基
                    { img: 'bookshelf', x: 1.12, y: 9.85, w: 1.90, h: 2.15, footOffset: 0.10, shadowRx: 0.44, shadowRy: 5 },
                    { img: 'bookshelf', x: 3.06, y: 9.85, w: 1.90, h: 2.15, footOffset: 0.10, shadowRx: 0.44, shadowRy: 5 },
                    { img: 'bookshelf', x: 5.00, y: 9.85, w: 1.90, h: 2.15, footOffset: 0.10, shadowRx: 0.44, shadowRy: 5 },
                    // 中央の青ラグ＋大テーブル＋椅子4脚（奥の椅子に分離スプライト scholar_seated が座る！）
                    // ※sortYOverride=14.70 により、勇者が机の北(y=13)を通ると奥、南(y=16)を通ると手前になる
                    { img: 'library_table_set', x: 2.50, y: 13.25, w: 4.00, h: 2.53, sortYOverride: 14.70, noShadow: true, hasCandle: true },

                    // === 帯③：東の騎士の間・武器庫 (x=13..19, y=11..17・7x7広々回遊) ===
                    // 北仕切り壁に武器ラック2基＋3連甲冑
                    { img: 'weapon_rack', x: 13.10, y: 10.02, w: 1.88, h: 1.92, footOffset: 0.10, shadowRx: 0.44, shadowRy: 5 },
                    { img: 'weapon_rack', x: 15.05, y: 10.02, w: 1.88, h: 1.92, footOffset: 0.10, shadowRx: 0.44, shadowRy: 5 },
                    { img: 'armor_stand', x: 17.08, y: 10.08, w: 0.78, h: 1.88, footOffset: 0.08, shadowRx: 0.45, shadowRy: 5 },
                    { img: 'armor_stand', x: 18.04, y: 10.08, w: 0.78, h: 1.88, footOffset: 0.08, shadowRx: 0.45, shadowRy: 5 },
                    { img: 'armor_stand', x: 19.00, y: 10.08, w: 0.78, h: 1.88, footOffset: 0.08, shadowRx: 0.45, shadowRy: 5 },
                    // 部屋中央の武器整備机（剣・斧・丸盾・砥石）
                    { img: 'armory_table', x: 15.30, y: 13.85, w: 2.38, h: 1.38, footOffset: 0.14, shadowRx: 0.44, shadowRy: 6 },

                    // === 帯④：仕切り壁②の内接石アーチ②（壁高さ完全一致・2.5Dくぐり抜け！） ===
                    { img: 'castle_wall_arch', x: 8.0, y: 17.625, w: 5.0, h: 2.375, sortYOverride: 20.02, noShadow: true },
                    { img: 'wall_torch', x: 8.42, y: 18.52, w: 0.38, h: 0.94, sortYOverride: 20.06, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 12.20, y: 18.52, w: 0.38, h: 0.94, sortYOverride: 20.06, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 2.35, y: 18.52, w: 0.38, h: 0.94, sortYOverride: 20.06, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 6.35, y: 18.52, w: 0.38, h: 0.94, sortYOverride: 20.06, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 14.27, y: 18.52, w: 0.38, h: 0.94, sortYOverride: 20.06, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 18.27, y: 18.52, w: 0.38, h: 0.94, sortYOverride: 20.06, noShadow: true, isTorch: true },

                    // 南エントランス広間の低め大理石柱4本
                    { img: 'pillar', x: 3.14, y: 19.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 6.14, y: 19.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 14.14, y: 19.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },
                    { img: 'pillar', x: 17.14, y: 19.75, w: 0.72, h: 2.25, footOffset: 0.08, shadowRx: 0.48, shadowRy: 6 },

                    // === 帯⑤：南大門（石門柱＋大きく開いた両開き木製大扉・南城壁と高さを揃えた2.5Dくぐり抜け！） ===
                    { img: 'castle_south_gate', x: 7.75, y: 22.85, w: 5.50, h: 4.10, sortYOverride: 26.85, noShadow: true },
                    { img: 'wall_torch', x: 8.18, y: 25.15, w: 0.38, h: 0.94, sortYOverride: 26.90, noShadow: true, isTorch: true },
                    { img: 'wall_torch', x: 12.44, y: 25.15, w: 0.38, h: 0.94, sortYOverride: 26.90, noShadow: true, isTorch: true }
                ]
            }
        };
    }

    hasScene(mapId) {
        return Boolean(this.SCENES[mapId]);
    }

    // シーン単位ロード（他エリアの未ロードや不備で既存エリアが巻き込まれない構造）
    ensureSceneLoaded(mapId) {
        const scene = this.SCENES[mapId];
        if (!scene) return;
        const keys = scene.requiredAssets || Object.keys(this.ASSET_LIST);
        for (const key of keys) {
            if (this.loadedKeys.has(key)) continue;
            const src = this.ASSET_LIST[key];
            if (!src) continue;
            this.loadedKeys.add(key);
            const img = new Image();
            img.decoding = 'async';
            img.src = src;
            this.images[key] = img;
        }
    }

    isSceneReady(mapId) {
        const scene = this.SCENES[mapId];
        if (!scene) return false;
        this.ensureSceneLoaded(mapId);
        const keys = scene.requiredAssets || Object.keys(this.ASSET_LIST);
        for (const key of keys) {
            const img = this.images[key];
            if (!img || !img.complete || img.naturalWidth === 0) return false;
        }
        return true;
    }

    ensureLoaded() {
        for (const mapId of Object.keys(this.SCENES)) {
            this.ensureSceneLoaded(mapId);
        }
    }

    isReady(mapId) {
        if (mapId) return this.isSceneReady(mapId);
        this.ensureLoaded();
        for (const key of Object.keys(this.ASSET_LIST)) {
            const img = this.images[key];
            if (!img || !img.complete || img.naturalWidth === 0) return false;
        }
        return true;
    }

    getNpcSpriteKey(npc) {
        if (npc.id === 'king' || npc.sprite === 'king') return 'king';
        if (npc.id === 'minister') return 'minister';
        if (npc.id === 'scholar') return 'scholar_seated';
        if (npc.id === 'guard' || npc.id === 'guard_east' || npc.sprite === 'guard') return 'soldier';
        if (npc.id === 'innkeeper' || npc.isInn) return 'innkeeper';
        if (npc.id === 'weapon_shop1' || npc.sprite === 'oldman') return 'merchant';
        return 'villager';
    }

    buildCastleGroundCanvas(map, scene, tw) {
        const worldW = map.width * tw;
        const worldH = map.height * tw;
        const ground = document.createElement('canvas');
        ground.width = worldW;
        ground.height = worldH;
        const gctx = ground.getContext('2d');

        const floorImg = this.images[scene.baseTile];
        const woodImg = this.images[scene.woodTile];
        const cobbleImg = this.images[scene.cobbleTile];
        const carpetImg = this.images[scene.carpetTile];
        const wallGlassImg = this.images[scene.wallTile];
        const wallPlainImg = this.images[scene.wallPlainTile];
        const wallTopImg = this.images[scene.wallTopTile];

        // 1. 全面にアンティーク石床を敷き詰め
        for (let y = 0; y < worldH; y += floorImg.height) {
            for (let x = 0; x < worldW; x += floorImg.width) {
                gctx.drawImage(floorImg, x, y);
            }
        }

        // 1b. 西の王立書庫 (x=1..8, y=11..18) を温かい木板フローリングへ切替（案1準拠）
        gctx.save();
        gctx.beginPath();
        gctx.rect(1 * tw, 11 * tw, 7 * tw, 7 * tw);
        gctx.clip();
        for (let y = 11 * tw; y < 18 * tw; y += woodImg.height) {
            for (let x = 1 * tw; x < 8 * tw; x += woodImg.width) {
                gctx.drawImage(woodImg, x, y);
            }
        }
        gctx.restore();

        // 1c. 南大門の外（y=25.0..28.0 の中央出口〜屋外石畳テラス）にマイラの町共用の石畳
        gctx.save();
        gctx.beginPath();
        gctx.rect(0, 26.7 * tw, worldW, 1.3 * tw);
        gctx.rect(8.5 * tw, 24.8 * tw, 4.0 * tw, 3.2 * tw);
        gctx.clip();
        for (let y = 24 * tw; y < worldH; y += cobbleImg.height) {
            for (let x = 0; x < worldW; x += cobbleImg.width) {
                gctx.drawImage(cobbleImg, x, y);
            }
        }
        gctx.restore();

        // 2. 真紅のロイヤルカーペット＋継ぎ目ゼロの一体化・金の二重縁取り
        const makeMask = () => {
            const c = document.createElement('canvas');
            c.width = worldW;
            c.height = worldH;
            return c;
        };
        const erodeMask = (srcMask, px) => {
            const out = makeMask();
            const octx = out.getContext('2d');
            octx.drawImage(srcMask, 0, 0);
            octx.globalCompositeOperation = 'destination-in';
            const offsets = [
                [-px, 0], [px, 0], [0, -px], [0, px],
                [-px, -px], [px, -px], [-px, px], [px, px]
            ];
            for (const [ox, oy] of offsets) {
                octx.drawImage(srcMask, ox, oy);
            }
            return out;
        };

        const outerMask = makeMask();
        const mctx = outerMask.getContext('2d');
        mctx.fillStyle = '#ffffff';
        const pxRects = (scene.carpetRects || []).map(r => ({
            x: Math.round(r.x * tw),
            y: Math.round(r.y * tw),
            w: Math.round(r.w * tw),
            h: Math.round(r.h * tw)
        }));
        for (const r of pxRects) {
            mctx.fillRect(r.x, r.y, r.w, r.h);
        }

        const mGoldIn = erodeMask(outerMask, 3);
        const mRedGap = erodeMask(outerMask, 5);
        const mInnerLine = erodeMask(outerMask, 6);

        const carpetComposite = makeMask();
        const cc = carpetComposite.getContext('2d');
        for (let y = 0; y < worldH; y += carpetImg.height) {
            for (let x = 0; x < worldW; x += carpetImg.width) {
                cc.drawImage(carpetImg, x, y);
            }
        }
        cc.globalCompositeOperation = 'destination-in';
        cc.drawImage(outerMask, 0, 0);

        const outerGoldBand = makeMask();
        const og = outerGoldBand.getContext('2d');
        og.fillStyle = '#d4a238';
        og.fillRect(0, 0, worldW, worldH);
        og.globalCompositeOperation = 'destination-in';
        og.drawImage(outerMask, 0, 0);
        og.globalCompositeOperation = 'destination-out';
        og.drawImage(mGoldIn, 0, 0);

        const innerGoldLine = makeMask();
        const ig = innerGoldLine.getContext('2d');
        ig.fillStyle = '#f8e08e';
        ig.fillRect(0, 0, worldW, worldH);
        ig.globalCompositeOperation = 'destination-in';
        ig.drawImage(mRedGap, 0, 0);
        ig.globalCompositeOperation = 'destination-out';
        ig.drawImage(mInnerLine, 0, 0);

        cc.globalCompositeOperation = 'source-over';
        cc.drawImage(outerGoldBand, 0, 0);
        cc.drawImage(innerGoldLine, 0, 0);

        gctx.save();
        gctx.filter = 'drop-shadow(0px 2px 1px rgba(20, 14, 10, 0.45))';
        gctx.drawImage(carpetComposite, 0, 0);
        gctx.restore();

        // --- ヘルパー：案1風のシャープな暗色石壁トップ（100%ドット絵タイル） ---
        const drawWallTopRect = (tx, ty, twCount, thCount) => {
            const rx = Math.round(tx * tw);
            const ry = Math.round(ty * tw);
            const rw = Math.round(twCount * tw);
            const rh = Math.round(thCount * tw);
            gctx.save();
            gctx.beginPath();
            gctx.rect(rx, ry, rw, rh);
            gctx.clip();
            const startX = Math.floor(rx / wallTopImg.width) * wallTopImg.width;
            const startY = Math.floor(ry / wallTopImg.height) * wallTopImg.height;
            for (let py = startY; py < ry + rh; py += wallTopImg.height) {
                for (let px = startX; px < rx + rw; px += wallTopImg.width) {
                    gctx.drawImage(wallTopImg, px, py);
                }
            }
            // 壁トップのシャープな濃色輪郭（案1のような締まったシルエット）
            gctx.fillStyle = 'rgba(18, 22, 28, 0.28)';
            gctx.fillRect(rx, ry, rw, rh);
            gctx.strokeStyle = 'rgba(180, 174, 162, 0.35)';
            gctx.lineWidth = 1.5;
            gctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2);
            gctx.strokeStyle = 'rgba(14, 16, 22, 0.85)';
            gctx.lineWidth = 1;
            gctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
            gctx.restore();
        };

        // --- ヘルパー：正面石壁パネル ---
        const drawFrontWallStrip = (tx, ty, twCount, thCount, useStainedGlass = false) => {
            const rx = Math.round(tx * tw);
            const ry = Math.round(ty * tw);
            const rw = Math.round(twCount * tw);
            const rh = Math.round(thCount * tw);
            const srcImg = useStainedGlass ? wallGlassImg : wallPlainImg;

            gctx.save();
            gctx.beginPath();
            gctx.rect(rx, ry, rw, rh);
            gctx.clip();
            if (useStainedGlass) {
                for (let px = rx; px < rx + rw; px += srcImg.width) {
                    gctx.drawImage(srcImg, 0, 0, srcImg.width, srcImg.height, px, ry, srcImg.width, rh);
                }
            } else {
                const srcH = Math.min(srcImg.height, rh);
                const srcY = srcImg.height - srcH;
                for (let px = rx; px < rx + rw; px += srcImg.width) {
                    gctx.drawImage(srcImg, 0, srcY, srcImg.width, srcH, px, ry, srcImg.width, rh);
                }
            }
            gctx.restore();

            // 正面壁直下の柔らかいアンビエントシャドウ
            const shGrad = gctx.createLinearGradient(0, ry + rh, 0, ry + rh + 16);
            shGrad.addColorStop(0, 'rgba(16, 12, 18, 0.42)');
            shGrad.addColorStop(1, 'rgba(16, 12, 18, 0)');
            gctx.fillStyle = shGrad;
            gctx.fillRect(rx, ry + rh, rw, 16);
        };

        const drawVertShadow = (xTile, yStart, yEnd, dir) => {
            const x = xTile * tw;
            const y = yStart * tw;
            const h = (yEnd - yStart) * tw;
            const grad = gctx.createLinearGradient(x, 0, x + dir * 12, 0);
            grad.addColorStop(0, 'rgba(16, 12, 18, 0.34)');
            grad.addColorStop(1, 'rgba(16, 12, 18, 0)');
            gctx.fillStyle = grad;
            gctx.fillRect(dir > 0 ? x : x - 12, y, 12, h);
        };

        // 3. 北側の正面城内壁（案1どおり：左ステンドグラス2連・中央無地石壁・右ステンドグラス2連）
        drawFrontWallStrip(1, 0.48, 1, 2.52, false);
        drawFrontWallStrip(2, 0.48, 6, 2.52, true);
        drawFrontWallStrip(8, 0.48, 5, 2.52, false);
        drawFrontWallStrip(13, 0.48, 6, 2.52, true);
        drawFrontWallStrip(19, 0.48, 1, 2.52, false);

        // 4. 仕切り壁①（上端 y=8.625 が内接アーチ castle_wall_arch と 1px 単位で一直線！）
        drawFrontWallStrip(1, 9.05, 7, 1.95, false);
        drawFrontWallStrip(13, 9.05, 7, 1.95, false);
        drawWallTopRect(1, 8.625, 7.05, 0.46);
        drawWallTopRect(12.95, 8.625, 7.05, 0.46);

        // 5. 中段の縦仕切り壁（西書庫壁 x=8 / 東武器庫壁 x=12、y=14..15 は2マス幅の明瞭な出入口！）
        drawWallTopRect(8, 11.0, 1, 2.45);
        drawWallTopRect(12, 11.0, 1, 2.45);
        // 出入口の上辺に立体石まぐさ（正面石壁）
        drawFrontWallStrip(8, 13.45, 1, 0.55, false);
        drawFrontWallStrip(12, 13.45, 1, 0.55, false);
        // 出入口の敷居（木製ステップで「ここが入口！」と一目で分かる）
        const drawDoorThreshold = (xTile, yTile, hTiles) => {
            const x = Math.round(xTile * tw);
            const y = Math.round(yTile * tw);
            const h = Math.round(hTiles * tw);
            gctx.fillStyle = '#5a3d24';
            gctx.fillRect(x + 2, y, tw - 4, h);
            gctx.fillStyle = '#8b623c';
            gctx.fillRect(x + 5, y + 2, tw - 10, h - 4);
            gctx.strokeStyle = 'rgba(28, 18, 10, 0.65)';
            gctx.lineWidth = 1;
            gctx.strokeRect(x + 2.5, y + 0.5, tw - 5, h - 1);
        };
        drawDoorThreshold(8, 14, 2);
        drawDoorThreshold(12, 14, 2);
        // 縦壁の下部（y=16..18）
        drawWallTopRect(8, 16.0, 1, 2.0);
        drawWallTopRect(12, 16.0, 1, 2.0);

        drawVertShadow(8, 11, 14, -1);
        drawVertShadow(9, 11, 14, 1);
        drawVertShadow(8, 16, 18, -1);
        drawVertShadow(9, 16, 18, 1);
        drawVertShadow(12, 11, 14, -1);
        drawVertShadow(13, 11, 14, 1);
        drawVertShadow(12, 16, 18, -1);
        drawVertShadow(13, 16, 18, 1);

        // 6. 仕切り壁②（上端 y=17.625 が内接アーチ②と 1px 単位で一直線！左右に小ステンドグラス各1枚）
        drawFrontWallStrip(1, 18.05, 2, 1.95, false);
        drawFrontWallStrip(3, 18.05, 3, 1.95, true);
        drawFrontWallStrip(6, 18.05, 2, 1.95, false);
        drawFrontWallStrip(13, 18.05, 2, 1.95, false);
        drawFrontWallStrip(15, 18.05, 3, 1.95, true);
        drawFrontWallStrip(18, 18.05, 2, 1.95, false);
        drawWallTopRect(1, 17.625, 7.05, 0.46);
        drawWallTopRect(12.95, 17.625, 7.05, 0.46);

        // 7. 南城壁（y=23.6..26.7・両開き木製大扉 castle_south_gate の左右に石造り城壁）
        drawFrontWallStrip(1, 24.25, 7, 2.45, false);
        drawFrontWallStrip(13, 24.25, 7, 2.45, false);
        drawWallTopRect(1, 23.65, 7.0, 0.65);
        drawWallTopRect(13, 23.65, 7.0, 0.65);

        // 8. 外周の暗色石壁枠（幅1タイル・案1準拠のシャープな額縁・黒余白ゼロ）
        drawWallTopRect(0, 0, map.width, 0.52);
        drawWallTopRect(0, 0, 1, 26.7);
        drawWallTopRect(map.width - 1, 0, 1, 26.7);
        drawVertShadow(1, 3, 24, 1);
        drawVertShadow(20, 3, 24, -1);

        // 9. 南大門の外から差し込む温かい屋外デイライト（石畳〜エントランスへ自然な光）
        const dayGrad = gctx.createLinearGradient(10.5 * tw, 28 * tw, 10.5 * tw, 22.8 * tw);
        dayGrad.addColorStop(0, 'rgba(255, 240, 185, 0.36)');
        dayGrad.addColorStop(0.55, 'rgba(255, 232, 165, 0.16)');
        dayGrad.addColorStop(1, 'rgba(255, 232, 165, 0)');
        gctx.fillStyle = dayGrad;
        gctx.beginPath();
        gctx.moveTo(8.8 * tw, 28 * tw);
        gctx.lineTo(12.2 * tw, 28 * tw);
        gctx.lineTo(11.6 * tw, 22.8 * tw);
        gctx.lineTo(9.4 * tw, 22.8 * tw);
        gctx.closePath();
        gctx.fill();

        // 南大門出口の控えめな金矢印
        for (const p of (map.portals || [])) {
            if (p.x === 10) {
                const px = p.x * tw;
                const py = p.y * tw;
                gctx.fillStyle = 'rgba(255, 248, 210, 0.88)';
                gctx.beginPath();
                gctx.moveTo(px + tw / 2, py + tw - 3);
                gctx.lineTo(px + tw / 2 - 7, py + tw - 11);
                gctx.lineTo(px + tw / 2 + 7, py + tw - 11);
                gctx.closePath();
                gctx.fill();
            }
        }

        return ground;
    }

    buildGroundCanvas(map, scene, tw) {
        const cacheKey = `${map.id}_${map.width}x${map.height}`;
        if (this.groundCache[cacheKey]) return this.groundCache[cacheKey];

        if (scene.kind === 'castle') {
            const castleGround = this.buildCastleGroundCanvas(map, scene, tw);
            this.groundCache[cacheKey] = castleGround;
            return castleGround;
        }

        const worldW = map.width * tw;
        const worldH = map.height * tw;
        const ground = document.createElement('canvas');
        ground.width = worldW;
        ground.height = worldH;
        const gctx = ground.getContext('2d');

        const baseImg = this.images[scene.baseTile];
        const cobbleImg = this.images.cobble;

        for (let y = 0; y < worldH; y += baseImg.height) {
            for (let x = 0; x < worldW; x += baseImg.width) {
                gctx.drawImage(baseImg, x, y);
            }
        }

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
        if (!scene || !this.isSceneReady(map.id)) return false;

        const tw = gfx.tileSize;
        const worldW = map.width * tw;
        const worldH = map.height * tw;

        // 滑らかなカメラ追従＋マップ端クランプ（黒余白ゼロ）
        const dx = game.player.x - game.camera.x;
        const dy = game.player.y - game.camera.y;
        if (Math.abs(dx) < 0.01) game.camera.x = game.player.x;
        else game.camera.x += dx * 0.32;
        if (Math.abs(dy) < 0.01) game.camera.y = game.player.y;
        else game.camera.y += dy * 0.32;

        let camX = Math.round(game.camera.x * tw + tw / 2 - game.canvas.width / 2);
        let camY = Math.round(game.camera.y * tw + tw / 2 - game.canvas.height / 2);
        camX = Math.max(0, Math.min(Math.max(0, worldW - game.canvas.width), camX));
        camY = Math.max(0, Math.min(Math.max(0, worldH - game.canvas.height), camY));

        // レイヤー1 & 2：床・書庫木床・屋外石畳・絨毯・石壁
        const ground = this.buildGroundCanvas(map, scene, tw);
        ctx.drawImage(ground, -camX, -camY);

        // レイヤー3 & 4：Yソート（内接石アーチ・南大門・玉座・座りキャラ・柱・家具・NPC・勇者）
        const drawList = [];
        const lamps = [];
        const braziers = [];
        const torches = [];
        const candles = [];
        let fountainPos = null;

        for (const prop of scene.props) {
            const px = Math.round(prop.x * tw - camX);
            const py = Math.round(prop.y * tw - camY);
            const pw = Math.round(prop.w * tw);
            const ph = Math.round(prop.h * tw);
            if (px + pw < -64 || px > game.canvas.width + 64 || py + ph < -64 || py > game.canvas.height + 64) continue;

            if (prop.isLamp) lamps.push({ x: px + pw / 2, y: py + 12 });
            if (prop.isBrazier) braziers.push({ x: px + pw / 2, y: py + Math.round(ph * 0.35) });
            if (prop.isTorch) torches.push({ x: px + pw / 2, y: py + Math.round(ph * 0.25) });
            if (prop.hasCandle) candles.push({ x: px + Math.round(pw * 0.63), y: py + Math.round(ph * 0.34) });
            if (prop.isFountain) fountainPos = { x: px + pw / 2, y: py + ph * 0.42 };

            const sortY = prop.sortYOverride !== undefined
                ? prop.sortYOverride * tw
                : (prop.y + prop.h - (prop.footOffset || 0.15)) * tw;
            drawList.push({
                sortY,
                draw: () => {
                    if (!prop.noShadow) {
                        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
                        ctx.beginPath();
                        ctx.ellipse(px + pw / 2, py + ph - 3, pw * (prop.shadowRx || 0.42), prop.shadowRy || 9, 0, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.drawImage(this.images[prop.img], px, py, pw, ph);
                }
            });
        }

        // NPC 描画エントリ（立ちNPC＋座り分離NPC両対応・呼吸＆会話反応付き）
        const indicators = [];
        const seatedMap = scene.seatedNpcConfigs || {};
        for (const npc of map.npcs) {
            if (!game.isNpcActive(npc)) continue;
            const seatCfg = seatedMap[npc.id];
            const isTalking = game.state === 'TALK' && game.talkingNpc && game.talkingNpc.id === npc.id;

            if (seatCfg && this.images[seatCfg.spriteKey]) {
                // 座り分離スプライト（玉座の王様・書庫の学者）：待機呼吸＋会話中うなずき対応
                const im = this.images[seatCfg.spriteKey];
                const nw = im.naturalWidth;
                const nh = im.naturalHeight;
                const drawH = Math.round(nh * (seatCfg.clipBottomRatio || 1.0));
                const sx = Math.round(seatCfg.anchorX * tw - nw / 2 - camX);
                const idle = isTalking
                    ? (Math.sin(now * 0.018) > 0.2 ? -1 : 0)
                    : (Math.sin(now * 0.0038 + npc.x * 1.7) > 0.72 ? -1 : 0);
                const sy = Math.round(seatCfg.topY * tw - camY + idle);

                drawList.push({
                    sortY: seatCfg.sortY * tw,
                    draw: () => {
                        ctx.drawImage(im, 0, 0, nw, drawH, sx, sy, nw, drawH);
                    }
                });

                const dist = Math.abs(npc.x - game.player.x) + Math.abs(npc.y - game.player.y);
                const isNear = dist <= 1;
                let icon = null;
                if (npc.id === 'king') icon = '👑';
                else if (isNear) icon = '💬';
                if (icon) {
                    indicators.push({ x: Math.round(seatCfg.anchorX * tw - tw / 2 - camX), y: sy - 2, icon, isNear });
                }
                continue;
            }

            // 通常の立ちNPC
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
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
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
            else if (npc.id === 'king') icon = '👑';
            else if (isNear) icon = '💬';
            if (icon) {
                indicators.push({ x: Math.round(footX - tw / 2), y: Math.round(footY - nh + 4), icon, isNear });
            }
        }

        // 勇者描画エントリ（歩行縦揺れなし・水平移動厳守・2.5Dアーチ下くぐり抜け対応）
        const heroIm = this.images.hero;
        const hw = heroIm.naturalWidth;
        const hh = heroIm.naturalHeight;
        const pFootX = Math.round(game.camera.x * tw + tw / 2 - camX);
        const pFootY = Math.round((game.camera.y + 1) * tw - 2 - camY);

        drawList.push({
            sortY: (game.camera.y + 1) * tw - 2,
            draw: () => {
                ctx.fillStyle = 'rgba(0, 0, 0, 0.40)';
                ctx.beginPath();
                ctx.ellipse(pFootX, pFootY, 13, 5, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.save();
                ctx.translate(pFootX, Math.round(pFootY - hh));
                if (game.player.dir === 'left') {
                    ctx.scale(-1, 1);
                }
                ctx.drawImage(heroIm, Math.round(-hw / 2), 0, hw, hh);
                ctx.restore();
            }
        });

        drawList.sort((a, b) => a.sortY - b.sortY);
        for (const item of drawList) item.draw();

        // レイヤー5：水しぶき・街灯・火鉢・壁掛けたいまつ・燭台・ステンドグラス陽光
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

        for (const b of braziers) {
            const flicker = Math.sin(t * 9.0 + b.x * 0.13 + b.y * 0.07) * 3.5;
            const r = 42 + flicker;
            const grad = ctx.createRadialGradient(b.x, b.y, 3, b.x, b.y, r);
            grad.addColorStop(0, 'rgba(255, 215, 110, 0.36)');
            grad.addColorStop(0.55, 'rgba(255, 150, 55, 0.14)');
            grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
            ctx.fill();

            for (let i = 0; i < 2; i++) {
                const ph = (t * 1.6 + i * 0.5 + b.x * 0.01) % 1;
                const ex = b.x + Math.sin(t * 5 + i * 2.4 + b.y) * 5;
                const ey = b.y - 3 - ph * 15;
                ctx.fillStyle = `rgba(255, 232, 140, ${(1 - ph) * 0.78})`;
                ctx.fillRect(Math.round(ex), Math.round(ey), 2, 2);
            }
        }

        for (const tr of torches) {
            const flicker = Math.sin(t * 10.5 + tr.x * 0.17 + tr.y * 0.11) * 2.5;
            const r = 28 + flicker;
            const grad = ctx.createRadialGradient(tr.x, tr.y, 2, tr.x, tr.y, r);
            grad.addColorStop(0, 'rgba(255, 220, 120, 0.34)');
            grad.addColorStop(0.6, 'rgba(255, 150, 55, 0.11)');
            grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, r, 0, Math.PI * 2);
            ctx.fill();
        }

        for (const c of candles) {
            const r = 22 + Math.sin(t * 8.2 + c.x) * 2;
            const grad = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, r);
            grad.addColorStop(0, 'rgba(255, 224, 130, 0.36)');
            grad.addColorStop(1, 'rgba(255, 170, 60, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
            ctx.fill();
        }

        // ステンドグラスから斜めに落ちる光の筋＋床の窓型ハイライト（案1準拠）
        const drawGlassRays = (xList, yTile, rayLen) => {
            if (!xList || xList.length === 0) return;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let idx = 0; idx < xList.length; idx++) {
                const gx = Math.round(xList[idx] * tw - camX);
                const gy = Math.round(yTile * tw - camY);
                if (gx < -140 || gx > game.canvas.width + 140 || gy > game.canvas.height) continue;
                const shimmer = 0.068 + Math.sin(t * 0.9 + idx * 1.1) * 0.014;
                const rayGrad = ctx.createLinearGradient(gx, gy, gx + 40, gy + rayLen);
                rayGrad.addColorStop(0, `rgba(215, 236, 255, ${(shimmer * 1.45).toFixed(3)})`);
                rayGrad.addColorStop(0.55, `rgba(255, 242, 195, ${(shimmer * 1.05).toFixed(3)})`);
                rayGrad.addColorStop(1, 'rgba(255, 242, 195, 0)');
                ctx.fillStyle = rayGrad;
                ctx.beginPath();
                ctx.moveTo(gx - 16, gy);
                ctx.lineTo(gx + 16, gy);
                ctx.lineTo(gx + 58, gy + rayLen);
                ctx.lineTo(gx + 12, gy + rayLen);
                ctx.closePath();
                ctx.fill();
            }
            ctx.restore();
        };
        drawGlassRays(scene.stainedGlassX, 1.5, 155);
        drawGlassRays(scene.lowerGlassX, 18.8, 105);

        gfx.drawMapAtmosphere(ctx, map.id, game.canvas.width, game.canvas.height, pFootX, pFootY, now);

        if (game.state === 'EXPLORE') {
            for (const ind of indicators) {
                gfx.drawNpcIndicator(ctx, ind.x, ind.y, ind.icon, ind.isNear, now);
            }
        }

        return true;
    }
}

const hd16 = new HD16Renderer();
