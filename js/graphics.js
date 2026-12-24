// 高品位プログラミング描画エンジン (外部アセット遅延ロード＋フォールバック対応)

class GraphicsEngine {
    constructor() {
        this.cache = {};
        this.tileSize = 32;
        this.monsterImages = {};
        this.monsterSpriteIds = new Set(['slime', 'dracky', 'skeleton', 'wizard', 'golem', 'dragon']);
        this.initBitmaps();
        this.initMonsterImages();
    }

    initMonsterImages() {
        // タイトル画面で即座に描画するスライムのみ先行ロードし、その他は必要時に遅延ロード
        this.loadMonsterImage('slime');
    }

    loadMonsterImage(id) {
        if (!id || !this.monsterSpriteIds.has(id)) return null;
        if (this.monsterImages[id]) return this.monsterImages[id];
        const img = new Image();
        img.decoding = 'async';
        img.src = `assets/monsters/${id}.png`;
        this.monsterImages[id] = img;
        return img;
    }

    buildPattern(palette, rows, scale = 2) {
        const h = rows.length;
        const w = rows[0].length;
        const canvas = document.createElement('canvas');
        canvas.width = w * scale;
        canvas.height = h * scale;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;

        for (let y = 0; y < h; y++) {
            const row = rows[y];
            for (let x = 0; x < w; x++) {
                const char = row[x];
                if (char === '.' || char === ' ') continue;
                const colorIdx = parseInt(char, 16);
                const color = palette[colorIdx];
                if (color && color !== 'transparent') {
                    ctx.fillStyle = color;
                    ctx.fillRect(x * scale, y * scale, scale, scale);
                }
            }
        }
        return canvas;
    }

    initBitmaps() {
        const PAL = {
            grass: ['#000000', '#2d8816', '#3db020', '#62d83e', '#1e5e0f'],
            tree:  ['#000000', '#124d08', '#207d10', '#32a81b', '#082e04', '#704214'],
            mountain: ['#000000', '#6b4c2b', '#966d42', '#baa07b', '#422c15', '#ffffff'],
            water: ['#000000', '#0f388a', '#1e5cd8', '#4b88ff', '#8ab8ff'],
            cWall: ['#000000', '#4a4a52', '#737380', '#a2a2b0', '#28282e'],
            cFloor: ['#000000', '#b8b8c8', '#dcdce8', '#ffffff', '#8c8c9c'],
            carpet: ['#000000', '#851010', '#c21f1f', '#e63e3e', '#ffcc00', '#540808'],
            tWall: ['#000000', '#361b09', '#542b0f', '#733c16', '#211005'],
            tFloor: ['#000000', '#9c6e3b', '#c29055', '#e0b379', '#704c24'],
            caveW: ['#000000', '#141420', '#222232', '#36364c', '#0a0a14'],
            caveF: ['#000000', '#a0886c', '#c2aa8c', '#e2cca8', '#786048'],
            stairs: ['#000000', '#333333', '#666666', '#999999', '#cccccc'],
            throne: ['#000000', '#ffcc00', '#ff9900', '#b82a2a', '#e64545', '#ffffff'],
            door:   ['#000000', '#704214', '#9e5f20', '#cf8232', '#ffcc00', '#422509'],
            bridge: ['#000000', '#704214', '#9e5f20', '#cf8232', '#1e5cd8', '#422509'],
            lava:   ['#000000', '#a31d00', '#d63400', '#ff6a00', '#ffb300'],
            sign:   ['#000000', '#542b0f', '#8f531f', '#d49b5d', '#ffcc00', '#ffffff', '#b81414'],
            chest:  ['#000000', '#542b0f', '#8f531f', '#d49b5d', '#ffcc00', '#ffffff', '#222222', '#ff9900'],
            castleIcon: ['#000000', '#1c4bd6', '#3b72ff', '#737380', '#d8d8e6', '#cc2929', '#ffcc00', '#331c0a'],
            townIcon:   ['#000000', '#b82a2a', '#e64545', '#d49b5d', '#704214', '#ffffff', '#ffcc00', '#3388cc'],
            hero:   ['#000000', '#1c4bd6', '#3b72ff', '#ffcc00', '#ffcca3', '#cc2929', '#ffffff', '#633812', '#96551b'],
            king:   ['#000000', '#ffcc00', '#ff9900', '#ffcca3', '#ffffff', '#b81414', '#e62e2e', '#401060', '#7020a0'],
            guard:  ['#000000', '#737380', '#a2a2b0', '#d8d8e6', '#ffcca3', '#b82a2a', '#ffcc00', '#40404a'],
            npc1:   ['#000000', '#e68a00', '#ffb347', '#ffcca3', '#ffffff', '#2a6ebb', '#4a94e8', '#b82a2a'],
            npc2:   ['#000000', '#2d882d', '#44b844', '#ffcca3', '#ffffff', '#633812', '#96551b', '#ffcc00'],
            oldman: ['#000000', '#737380', '#a2a2b0', '#ffffff', '#ffcca3', '#524035', '#7a6050', '#885522'],
            mapDragon: ['#000000', '#166e2c', '#229e41', '#38cc5e', '#ffcc00', '#ff2222', '#ffffff', '#0f471d'],
            desert: ['#000000', '#d4aa6a', '#e6c28a', '#f5dba8', '#b88a4a'],
            // --- メルキド (town2) 専用パレット: 砂漠サンドストーン ---
            melkidWall: ['#000000', '#5e482d', '#856942', '#ad8d5d', '#3d2e1b'],
            melkidFloor: ['#000000', '#544636', '#756450', '#9c8871', '#382f23'],
            // --- 竜王の城 (dungeon3) 専用パレット: 暗黒の魔城 ---
            ryuohWall:   ['#000000', '#1c1524', '#2e223b', '#47365c', '#110c17'],
            ryuohFloor:  ['#000000', '#241d2e', '#392f47', '#544669', '#16111c'],
            ryuohCarpet: ['#000000', '#420000', '#730d0d', '#a31717', '#380a30', '#240000'],
            ryuohThrone: ['#000000', '#4a0808', '#781212', '#a81d1d', '#e62e2e', '#222222'],
            ryuohIcon:   ['#000000', '#6b0f0f', '#a81919', '#2d253b', '#4d4063', '#e62e2e', '#ff2222', '#140f1a']
        };
        this.PAL = PAL;
    }

    getTilePattern(tileType, mapId = 'default') {
        switch (tileType) {
            case TILE.DESERT: // 砂漠
                return {
                    pal: this.PAL.desert,
                    data: [
                        "1211211112112111",
                        "2222221222222212",
                        "1232122212321222",
                        "1121112111211121",
                        "1111211111112111",
                        "2122222121222221",
                        "2223212222232122",
                        "1212111212121112",
                        "1211211112112111",
                        "2222221222222212",
                        "1232122212321222",
                        "1121112111211121",
                        "1111211111112111",
                        "2122222121222221",
                        "2223212222232122",
                        "1212111212121112"
                    ]
                };

            case TILE.GRASS: // 草原
                return {
                    pal: this.PAL.grass,
                    data: [
                        "1211211112112111",
                        "2222221222222212",
                        "1232122212321222",
                        "1121112111211121",
                        "1111211111112111",
                        "2122222121222221",
                        "2223212222232122",
                        "1212111212121112",
                        "1211211112112111",
                        "2222221222222212",
                        "1232122212321222",
                        "1121112111211121",
                        "1111211111112111",
                        "2122222121222221",
                        "2223212222232122",
                        "1212111212121112"
                    ]
                };

            case TILE.TREES: // 森林
                return {
                    pal: this.PAL.tree,
                    data: [
                        "....0000000.....",
                        "...023333220....",
                        "..02333333220...",
                        ".0233333333220..",
                        ".0233322333320..",
                        "023332112333320.",
                        "023321111233320.",
                        "023321111233320.",
                        "022332112332220.",
                        ".0223322332220..",
                        ".0122233222210..",
                        "..01122222110...",
                        "...000555000....",
                        ".....05550......",
                        "....0555550.....",
                        "....0000000....."
                    ]
                };

            case TILE.MOUNTAIN: // 岩山
                return {
                    pal: this.PAL.mountain,
                    data: [
                        ".......00.......",
                        "......0320......",
                        ".....033220.....",
                        "....03331220....",
                        "....03321120....",
                        "...0333211220...",
                        "..033332111220..",
                        "..033322141120..",
                        ".03333211441220.",
                        "0333322114411220",
                        "0333221114411120",
                        "0333211144411120",
                        "0332211444411220",
                        "0332114444412220",
                        "0322144444422220",
                        "0000000000000000"
                    ]
                };

            case TILE.WATER: // 海・水
                return {
                    pal: this.PAL.water,
                    data: [
                        "1111221111112211",
                        "1112332111123321",
                        "1223443221234432",
                        "2234444322344443",
                        "1223443221234432",
                        "1112332111123321",
                        "1111221111112211",
                        "1111111111111111",
                        "1122111111221111",
                        "1233211111233211",
                        "2344322112344322",
                        "3444432223444432",
                        "2344322112344322",
                        "1233211111233211",
                        "1122111111221111",
                        "1111111111111111"
                    ]
                };

            case TILE.CASTLE_WALL: // 城壁 (ラダトーム: 白亜 / 竜王の城: 漆黒闇紫)
                return {
                    pal: (mapId === 'dungeon3') ? this.PAL.ryuohWall : this.PAL.cWall,
                    data: [
                        "2333321233332123",
                        "3333331333333133",
                        "2333321233332123",
                        "1111111111111111",
                        "3212333321233332",
                        "3313333331333333",
                        "3212333321233332",
                        "1111111111111111",
                        "2333321233332123",
                        "3333331333333133",
                        "2333321233332123",
                        "1111111111111111",
                        "3212333321233332",
                        "3313333331333333",
                        "3212333321233332",
                        "1111111111111111"
                    ]
                };

            case TILE.CASTLE_FLOOR: // 城床 (ラダトーム: 白大理石 / 竜王の城: 闇紫魔界床)
                return {
                    pal: (mapId === 'dungeon3') ? this.PAL.ryuohFloor : this.PAL.cFloor,
                    data: [
                        "2222222422222224",
                        "2333332423333324",
                        "2333332423333324",
                        "2333332423333324",
                        "2333332423333324",
                        "2333332423333324",
                        "2222222422222224",
                        "4444444444444444",
                        "2222222422222224",
                        "2333332423333324",
                        "2333332423333324",
                        "2333332423333324",
                        "2333332423333324",
                        "2333332423333324",
                        "2222222422222224",
                        "4444444444444444"
                    ]
                };

            case TILE.CARPET: // 絨毯 (ラダトーム: 王室深紅 / 竜王の城: 血染めダーククリムゾン)
                return {
                    pal: (mapId === 'dungeon3') ? this.PAL.ryuohCarpet : this.PAL.carpet,
                    data: [
                        "4444444444444444",
                        "4223222322232224",
                        "4233323332333224",
                        "4223222322232224",
                        "4322232223222324",
                        "4332333233323334",
                        "4322232223222324",
                        "4223222322232224",
                        "4233323332333224",
                        "4223222322232224",
                        "4322232223222324",
                        "4332333233323334",
                        "4322232223222324",
                        "4223222322232224",
                        "4233323332333224",
                        "4444444444444444"
                    ]
                };

            case TILE.TOWN_WALL: // 町の壁 (マイラ: ブラウンウッド / メルキド: 砂漠サンドストーン)
                return {
                    pal: (mapId === 'town2') ? this.PAL.melkidWall : this.PAL.tWall,
                    data: [
                        "2333321233332123",
                        "3333331333333133",
                        "2333321233332123",
                        "1111111111111111",
                        "3212333321233332",
                        "3313333331333333",
                        "3212333321233332",
                        "1111111111111111",
                        "2333321233332123",
                        "3333331333333133",
                        "2333321233332123",
                        "1111111111111111",
                        "3212333321233332",
                        "3313333331333333",
                        "3212333321233332",
                        "1111111111111111"
                    ]
                };

            case TILE.TOWN_FLOOR: // 町の床 (マイラ: 木目フロア / メルキド: オアシス石畳)
                return {
                    pal: (mapId === 'town2') ? this.PAL.melkidFloor : this.PAL.tFloor,
                    data: [
                        "2333333333333331",
                        "2222222222222221",
                        "1111111111111111",
                        "3333333123333333",
                        "2222222122222222",
                        "1111111111111111",
                        "2333333333333331",
                        "2222222222222221",
                        "1111111111111111",
                        "3333333123333333",
                        "2222222122222222",
                        "1111111111111111",
                        "2333333333333331",
                        "2222222222222221",
                        "1111111111111111",
                        "3333333123333333"
                    ]
                };

            case TILE.SIGN_INN: // 宿屋の「宿」看板アイコン
                return {
                    pal: this.PAL.sign,
                    data: [
                        "..000000000000..",
                        ".03333333333330.",
                        "0333333333333330",
                        "0333333633333330", // 「宿」の文字
                        "0333336663333330",
                        "0333666666633330",
                        "0333336336333330",
                        "0333666666663330",
                        "0333636336363330",
                        "0333666666663330",
                        "0333636336363330",
                        "0333666666663330",
                        "0333333333333330",
                        ".02222222222220.",
                        "....01100110....",
                        "....01100110...."
                    ]
                };

            case TILE.BRICK:
                return {
                    pal: (mapId === 'town2') ? this.PAL.melkidWall : this.PAL.tWall,
                    data: [
                        "2333212333212333",
                        "3333313333313333",
                        "1111111111111111",
                        "3212333212333212",
                        "3313333313333313",
                        "1111111111111111",
                        "2333212333212333",
                        "3333313333313333",
                        "1111111111111111",
                        "3212333212333212",
                        "3313333313333313",
                        "1111111111111111",
                        "2333212333212333",
                        "3333313333313333",
                        "1111111111111111",
                        "3212333212333212"
                    ]
                };

            case TILE.CAVE_WALL:
                return {
                    pal: this.PAL.caveW,
                    data: [
                        "0000000000000000",
                        "0122101232101220",
                        "0233212333212320",
                        "0233323333323320",
                        "0123322333223210",
                        "0012211222112100",
                        "0122101232101220",
                        "0233212333212320",
                        "0233323333323320",
                        "0123322333223210",
                        "0012211222112100",
                        "0122101232101220",
                        "0233212333212320",
                        "0233323333323320",
                        "0122211222112210",
                        "0000000000000000"
                    ]
                };

            case TILE.CAVE_FLOOR:
                return {
                    pal: this.PAL.caveF,
                    data: [
                        "1111211111112111",
                        "1222221112222211",
                        "1233221112332211",
                        "1122211111222111",
                        "1111111211111112",
                        "1111112321111123",
                        "1111111211111112",
                        "1121111111211111",
                        "1232111112321111",
                        "1121111111211111",
                        "1111111211111112",
                        "1111112321111123",
                        "1111111211111112",
                        "1222221112222211",
                        "1233221112332211",
                        "1122211111222111"
                    ]
                };

            case TILE.STAIRS_DOWN:
            case TILE.STAIRS_UP:
                return {
                    pal: this.PAL.stairs,
                    data: [
                        "0000000000000000",
                        "0444444444444440",
                        "0433333333333340",
                        "0000000000000000",
                        "0033333333333300",
                        "0032222222222300",
                        "0000000000000000",
                        "0002222222222000",
                        "0002111111112000",
                        "0000000000000000",
                        "0000111111110000",
                        "0000100000010000",
                        "0000000000000000",
                        "0000000000000000",
                        "0000000000000000",
                        "0000000000000000"
                    ]
                };

            case TILE.THRONE:
                return {
                    pal: (mapId === 'dungeon3') ? this.PAL.ryuohThrone : this.PAL.throne,
                    data: [
                        "....00111100....",
                        "...0122222210...",
                        "..012344443210..",
                        "..012444444210..",
                        ".01244333344210.",
                        ".01243333334210.",
                        ".01243333334210.",
                        ".01244333344210.",
                        ".01224444442210.",
                        ".01122222222110.",
                        "0122222222222210",
                        "0124444444444210",
                        "0124333333334210",
                        "0124333333334210",
                        "0122444444442210",
                        "0000000000000000"
                    ]
                };

            case TILE.DOOR:
                return {
                    pal: this.PAL.door,
                    data: [
                        "0000000000000000",
                        "0233333333333320",
                        "0311111111111130",
                        "0312222112222130",
                        "0312332112332130",
                        "0312332112332130",
                        "0312222112222130",
                        "0311111114411130",
                        "0311111114411130",
                        "0312222112222130",
                        "0312332112332130",
                        "0312332112332130",
                        "0312222112222130",
                        "0311111111111130",
                        "0233333333333320",
                        "0000000000000000"
                    ]
                };

            case TILE.BRIDGE:
                return {
                    pal: this.PAL.bridge,
                    data: [
                        "4012333333332104",
                        "4012333333332104",
                        "4000000000000004",
                        "4012333333332104",
                        "4012333333332104",
                        "4000000000000004",
                        "4012333333332104",
                        "4012333333332104",
                        "4000000000000004",
                        "4012333333332104",
                        "4012333333332104",
                        "4000000000000004",
                        "4012333333332104",
                        "4012333333332104",
                        "4000000000000004",
                        "4012333333332104"
                    ]
                };

            case TILE.LAVA:
                return {
                    pal: this.PAL.lava,
                    data: [
                        "1122111111221111",
                        "1233211111233211",
                        "2344322112344322",
                        "3444432223444432",
                        "2344322112344322",
                        "1233211111233211",
                        "1122111111221111",
                        "1111111111111111",
                        "1111221111112211",
                        "1112332111123321",
                        "1223443221234432",
                        "2234444322344443",
                        "1223443221234432",
                        "1112332111123321",
                        "1111221111112211",
                        "1111111111111111"
                    ]
                };

            case TILE.CHEST: // 宝箱 (閉)
                return {
                    pal: this.PAL.chest,
                    data: [
                        "....00000000....",
                        "...0444444440...",
                        "..042222222240..",
                        ".04233333333240.",
                        "0423333333333240",
                        "0444444444444440",
                        "0422222442222240",
                        "0423332442333240",
                        "0423332442333240",
                        "0423332002333240", // 鍵穴
                        "0423332442333240",
                        "0422222442222240",
                        "0444444444444440",
                        ".04222222222240.",
                        "..044444444440..",
                        "...0000000000..."
                    ]
                };

            case TILE.CHEST_OPEN: // 宝箱 (開)
                return {
                    pal: this.PAL.chest,
                    data: [
                        "...0000000000...",
                        "..044444444440..",
                        ".04233333333240.",
                        "0423333333333240",
                        "0000000000000000",
                        ".06666666666660.", // 暗い内部
                        ".06666666666660.",
                        ".06666666666660.",
                        "0444444444444440",
                        "0422222442222240",
                        "0423332442333240",
                        "0423332442333240",
                        "0422222442222240",
                        "0444444444444440",
                        ".04222222222240.",
                        "...0000000000..."
                    ]
                };

            case TILE.CASTLE_ICON: // フィールドお城アイコン (ラダトーム: 白亜・青屋根 / 竜王城: 黒紫・紅蓮眼)
                return {
                    pal: (mapId === 'field2') ? this.PAL.ryuohIcon : this.PAL.castleIcon,
                    data: [
                        "...020....020...",
                        "..02220..02220..",
                        "..01210..01210..",
                        "..044400004440..",
                        ".04434444443440.",
                        ".04333444433340.",
                        ".04434444443440.",
                        "0444444004444440",
                        "0444440770444440",
                        "0444440770444440",
                        "0444440770444440",
                        "0444440770444440",
                        "0444444004444440",
                        "0444444444444440",
                        "0344444444444430",
                        "0000000000000000"
                    ]
                };

            case TILE.TOWN_ICON: // フィールド町・宿アイコン (赤屋根・煙突・宿サイン)
                return {
                    pal: this.PAL.townIcon,
                    data: [
                        "....040.........",
                        "....040...00....",
                        "...0000..0220...",
                        "..012210022220..",
                        ".01222212222220.",
                        "0122222222222220",
                        "0000000000000000",
                        "0333333333333330",
                        "0366633333366630", // 宿サイン
                        "0366633003366630",
                        "0333330440333330",
                        "0333330440333330",
                        "0333330440333330",
                        "0333330440333330",
                        "0333333003333330",
                        "0000000000000000"
                    ]
                };

            default:
                return null;
        }
    }

    isWallTile(tileType) {
        return tileType === TILE.CASTLE_WALL || tileType === TILE.TOWN_WALL || tileType === TILE.CAVE_WALL;
    }

    drawTile(ctx, tileType, x, y, mapId = 'default', neighbors = null, now = 0) {
        const key = `tile_${tileType}_${mapId}`;
        if (!this.cache[key]) {
            const pat = this.getTilePattern(tileType, mapId);
            if (pat) {
                this.cache[key] = this.buildPattern(pat.pal, pat.data, 2);
            }
        }
        if (this.cache[key]) {
            ctx.drawImage(this.cache[key], x, y, this.tileSize, this.tileSize);
        } else {
            ctx.fillStyle = '#000000';
            ctx.fillRect(x, y, this.tileSize, this.tileSize);
        }

        const ts = this.tileSize;
        const t = now * 0.001;

        // --- 1. タイル別アニメーション＆質感オーバーレイ ---
        if (tileType === TILE.WATER) {
            // 波のゆらめき＆きらめき
            const wavePhase = Math.sin(t * 2.4 + (x + y) * 0.05);
            const waveOffset = Math.round(wavePhase * 2);
            ctx.fillStyle = 'rgba(180, 235, 255, 0.22)';
            ctx.fillRect(x + 4 + waveOffset, y + 7, 10, 2);
            ctx.fillRect(x + 16 - waveOffset, y + 21, 10, 2);
            if (Math.sin(t * 3.1 + x * 0.13 + y * 0.09) > 0.72) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
                ctx.fillRect(x + 12 + waveOffset, y + 13, 3, 2);
            }

            // オートタイル海岸線（隣接が海・橋でない辺に砂浜＆白波を描画）
            if (neighbors) {
                const isLand = (nb) => nb !== undefined && nb !== null && nb !== TILE.WATER && nb !== TILE.BRIDGE;
                const foamAlpha = 0.35 + 0.2 * Math.sin(t * 3.2 + (x + y) * 0.04);
                const shoreColor = mapId === 'field2' || mapId === 'town2' ? 'rgba(222, 184, 118, 0.72)' : 'rgba(196, 178, 128, 0.65)';
                const foamColor = `rgba(235, 250, 255, ${foamAlpha.toFixed(2)})`;
                if (isLand(neighbors.up)) {
                    ctx.fillStyle = shoreColor;
                    ctx.fillRect(x, y, ts, 3);
                    ctx.fillStyle = foamColor;
                    ctx.fillRect(x, y + 3, ts, 2);
                }
                if (isLand(neighbors.down)) {
                    ctx.fillStyle = shoreColor;
                    ctx.fillRect(x, y + ts - 3, ts, 3);
                    ctx.fillStyle = foamColor;
                    ctx.fillRect(x, y + ts - 5, ts, 2);
                }
                if (isLand(neighbors.left)) {
                    ctx.fillStyle = shoreColor;
                    ctx.fillRect(x, y, 3, ts);
                    ctx.fillStyle = foamColor;
                    ctx.fillRect(x + 3, y, 2, ts);
                }
                if (isLand(neighbors.right)) {
                    ctx.fillStyle = shoreColor;
                    ctx.fillRect(x + ts - 3, y, 3, ts);
                    ctx.fillStyle = foamColor;
                    ctx.fillRect(x + ts - 5, y, 2, ts);
                }
            }
        } else if (tileType === TILE.LAVA) {
            // 脈打つ溶岩グロー＆泡
            const pulse = 0.16 + 0.14 * Math.sin(t * 3.5 + x * 0.08 + y * 0.06);
            ctx.fillStyle = `rgba(255, 190, 60, ${pulse.toFixed(2)})`;
            ctx.fillRect(x, y, ts, ts);
            const bx = x + 6 + Math.floor(((Math.sin(t * 1.8 + y) + 1) * 0.5) * 16);
            const by = y + 6 + Math.floor(((Math.cos(t * 2.1 + x) + 1) * 0.5) * 16);
            ctx.fillStyle = 'rgba(255, 245, 170, 0.65)';
            ctx.fillRect(bx, by, 4, 3);
        } else if (tileType === TILE.CHEST) {
            // 宝箱の定期的な金色きらめき
            const sparkle = Math.sin(t * 4.2 + x * 0.1 + y * 0.1);
            if (sparkle > 0.78) {
                ctx.fillStyle = 'rgba(255, 250, 190, 0.85)';
                ctx.fillRect(x + 15, y + 9, 2, 6);
                ctx.fillRect(x + 13, y + 11, 6, 2);
            }
        } else if (tileType === TILE.THRONE) {
            // 玉座の荘厳な微光
            const glow = 0.10 + 0.06 * Math.sin(t * 2.0);
            ctx.fillStyle = `rgba(255, 225, 120, ${glow.toFixed(2)})`;
            ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
        } else if (tileType === TILE.CARPET && neighbors) {
            // カーペット両端の自動金縁装飾
            const gold = mapId === 'dungeon3' ? 'rgba(220, 120, 255, 0.65)' : 'rgba(255, 212, 85, 0.75)';
            ctx.fillStyle = gold;
            if (neighbors.left !== TILE.CARPET) ctx.fillRect(x + 1, y, 2, ts);
            if (neighbors.right !== TILE.CARPET) ctx.fillRect(x + ts - 3, y, 2, ts);
            if (neighbors.up !== TILE.CARPET) ctx.fillRect(x, y + 1, ts, 2);
            if (neighbors.down !== TILE.CARPET) ctx.fillRect(x, y + ts - 3, ts, 2);
        } else if (tileType === TILE.TREES) {
            // 森の木漏れ日ハイライト
            const sway = Math.sin(t * 1.9 + x * 0.07 + y * 0.05) > 0.65 ? 0.14 : 0.06;
            ctx.fillStyle = `rgba(180, 255, 160, ${sway})`;
            ctx.fillRect(x + 8, y + 6, 6, 4);
        }

        // --- 2. HD-2D風 2.5D立体エッジ＆落ち影 ---
        if (neighbors) {
            if (this.isWallTile(tileType)) {
                // 壁の上端・下端にハイライトと厚みラインを追加
                if (!this.isWallTile(neighbors.up)) {
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
                    ctx.fillRect(x, y, ts, 2);
                }
                if (!this.isWallTile(neighbors.down)) {
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
                    ctx.fillRect(x, y + ts - 3, ts, 3);
                }
            } else {
                // 床タイル側：上または左に壁がある場合に柔らかい落ち影を投影
                if (this.isWallTile(neighbors.up)) {
                    const grad = ctx.createLinearGradient(x, y, x, y + 11);
                    grad.addColorStop(0, 'rgba(0, 0, 0, 0.44)');
                    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    ctx.fillStyle = grad;
                    ctx.fillRect(x, y, ts, 11);
                }
                if (this.isWallTile(neighbors.left)) {
                    const grad = ctx.createLinearGradient(x, y, x + 7, y);
                    grad.addColorStop(0, 'rgba(0, 0, 0, 0.24)');
                    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                    ctx.fillStyle = grad;
                    ctx.fillRect(x, y, 7, ts);
                }
            }
        }
    }

    // キャラクター足元の接地シャドウ（HD-2D立体感）
    drawCharacterShadow(ctx, x, y) {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.beginPath();
        ctx.ellipse(x + this.tileSize / 2, y + this.tileSize - 3, 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    // エリア別・環境ライティング＆パーティクル演出（HD-2D風）
    drawMapAtmosphere(ctx, mapId, width, height, playerCenterX, playerCenterY, now) {
        const t = now * 0.001;
        ctx.save();

        if (mapId === 'dungeon' || mapId === 'dungeon2' || mapId === 'dungeon3') {
            // 洞窟・火山・竜王の城：たいまつ/聖光の揺らぐ光源＋ビネット
            const flicker = Math.sin(t * 7.3) * 5 + Math.cos(t * 11.1) * 3;
            const innerR = 46 + flicker * 0.5;
            const outerR = (mapId === 'dungeon' ? 235 : 265) + flicker;
            const lightGrad = ctx.createRadialGradient(
                playerCenterX, playerCenterY, innerR,
                playerCenterX, playerCenterY, outerR
            );

            if (mapId === 'dungeon') {
                lightGrad.addColorStop(0, 'rgba(255, 200, 120, 0.08)');
                lightGrad.addColorStop(0.48, 'rgba(15, 10, 20, 0.14)');
                lightGrad.addColorStop(1, 'rgba(0, 0, 10, 0.68)');
            } else if (mapId === 'dungeon2') {
                lightGrad.addColorStop(0, 'rgba(255, 160, 75, 0.10)');
                lightGrad.addColorStop(0.55, 'rgba(40, 8, 5, 0.15)');
                lightGrad.addColorStop(1, 'rgba(18, 2, 2, 0.58)');
            } else {
                // dungeon3: 竜王の城（暗紫の瘴気＋勇者周囲の淡い聖光）
                lightGrad.addColorStop(0, 'rgba(180, 220, 255, 0.09)');
                lightGrad.addColorStop(0.52, 'rgba(25, 5, 40, 0.18)');
                lightGrad.addColorStop(1, 'rgba(10, 0, 20, 0.66)');
            }
            ctx.fillStyle = lightGrad;
            ctx.fillRect(0, 0, width, height);

            // 火の粉 / 魔力塵パーティクル
            const count = mapId === 'dungeon' ? 14 : 22;
            for (let i = 0; i < count; i++) {
                const seed = i * 97.3;
                const px = ((seed * 31.7 + Math.sin(t * 0.9 + seed) * 28) % width + width) % width;
                const speed = mapId === 'dungeon' ? 10 : 28;
                const py = ((height - ((t * speed + seed * 19) % height)) + height) % height;
                const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 4.5 + seed));
                if (mapId === 'dungeon2') {
                    ctx.fillStyle = `rgba(255, ${140 + (i % 3) * 40}, 50, ${alpha.toFixed(2)})`;
                } else if (mapId === 'dungeon3') {
                    ctx.fillStyle = i % 2 === 0
                        ? `rgba(235, 90, 255, ${alpha.toFixed(2)})`
                        : `rgba(255, 70, 110, ${alpha.toFixed(2)})`;
                } else {
                    ctx.fillStyle = `rgba(210, 225, 255, ${(alpha * 0.55).toFixed(2)})`;
                }
                ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2);
            }
        } else if (mapId === 'castle') {
            // ラダトーム城：ステンドグラスから差し込む光の帯（ゴッドレイ）＋舞う光の塵
            for (let i = 0; i < 3; i++) {
                const bx = 70 + i * 155 + Math.sin(t * 0.5 + i) * 6;
                const rayGrad = ctx.createLinearGradient(bx, 0, bx + 65, height * 0.72);
                rayGrad.addColorStop(0, 'rgba(255, 244, 200, 0.13)');
                rayGrad.addColorStop(0.65, 'rgba(255, 235, 170, 0.05)');
                rayGrad.addColorStop(1, 'rgba(255, 235, 170, 0)');
                ctx.fillStyle = rayGrad;
                ctx.beginPath();
                ctx.moveTo(bx, 0);
                ctx.lineTo(bx + 54, 0);
                ctx.lineTo(bx + 120, height * 0.72);
                ctx.lineTo(bx + 42, height * 0.72);
                ctx.closePath();
                ctx.fill();
            }
            for (let i = 0; i < 16; i++) {
                const seed = i * 53.1;
                const px = ((seed * 41 + Math.sin(t * 0.6 + seed) * 24) % width + width) % width;
                const py = ((t * 8 + seed * 29) % height + height) % height;
                const alpha = 0.2 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.5 + seed));
                ctx.fillStyle = `rgba(255, 245, 195, ${alpha.toFixed(2)})`;
                ctx.fillRect(Math.floor(px), Math.floor(py), 2, 2);
            }
        } else if (mapId === 'field2' || mapId === 'town2') {
            // 砂漠・メルキド：暖色の陽射しティント＋斜めに流れる砂塵
            const sunGrad = ctx.createLinearGradient(0, 0, 0, height);
            sunGrad.addColorStop(0, 'rgba(255, 190, 100, 0.12)');
            sunGrad.addColorStop(1, 'rgba(255, 140, 50, 0.04)');
            ctx.fillStyle = sunGrad;
            ctx.fillRect(0, 0, width, height);

            const dustCount = mapId === 'field2' ? 20 : 12;
            for (let i = 0; i < dustCount; i++) {
                const seed = i * 71.7;
                const px = ((t * 42 + seed * 37) % width + width) % width;
                const py = ((t * 14 + seed * 23 + Math.sin(t * 2 + seed) * 8) % height + height) % height;
                const alpha = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 3 + seed));
                ctx.fillStyle = `rgba(255, 232, 185, ${alpha.toFixed(2)})`;
                ctx.fillRect(Math.floor(px), Math.floor(py), 3, 2);
            }
        } else {
            // 草原フィールド・マイラの町：爽やかな木漏れ日＋そよ風の花びら/綿毛
            const skyGlow = ctx.createLinearGradient(0, 0, width * 0.7, height * 0.55);
            skyGlow.addColorStop(0, 'rgba(255, 250, 215, 0.10)');
            skyGlow.addColorStop(1, 'rgba(255, 250, 215, 0)');
            ctx.fillStyle = skyGlow;
            ctx.fillRect(0, 0, width, height);

            const leafCount = mapId === 'town' ? 14 : 16;
            for (let i = 0; i < leafCount; i++) {
                const seed = i * 61.3;
                const px = ((t * 18 + seed * 43 + Math.sin(t * 1.4 + seed) * 18) % width + width) % width;
                const py = ((t * 12 + seed * 27) % height + height) % height;
                const alpha = 0.28 + 0.32 * (0.5 + 0.5 * Math.sin(t * 2.8 + seed));
                ctx.fillStyle = i % 3 === 0
                    ? `rgba(255, 235, 245, ${alpha.toFixed(2)})`
                    : `rgba(245, 255, 220, ${alpha.toFixed(2)})`;
                ctx.fillRect(Math.floor(px), Math.floor(py), 3, 2);
            }
        }

        ctx.restore();
    }

    // --- 戦闘シーン専用・プログラミング背景描画エンジン ---
    drawBattleBackground(ctx, mapId, width, height) {
        ctx.save();

        const horizonY = 195; // 地平線の高さ

        if (mapId === 'field2') {
            // =========================
            // 🏜️ 砂漠バトル背景 (第2章フィールド)
            // =========================
            // 1. 空 (灼熱の黄昏・オレンジグラデーション)
            const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
            skyGrad.addColorStop(0, '#782d0e');
            skyGrad.addColorStop(0.5, '#ba5718');
            skyGrad.addColorStop(1, '#e39846');
            ctx.fillStyle = skyGrad;
            ctx.fillRect(0, 0, width, horizonY);

            // 太陽の照り返し
            ctx.fillStyle = 'rgba(255, 230, 180, 0.25)';
            ctx.beginPath();
            ctx.arc(320, 90, 45, 0, Math.PI * 2);
            ctx.fill();

            // 2. 遠景の砂丘シルエット
            ctx.fillStyle = '#9e5a22';
            ctx.beginPath();
            ctx.moveTo(0, horizonY);
            ctx.quadraticCurveTo(120, horizonY - 45, 240, horizonY - 15);
            ctx.quadraticCurveTo(360, horizonY + 5, width, horizonY - 35);
            ctx.lineTo(width, horizonY);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#b8702c';
            ctx.beginPath();
            ctx.moveTo(0, horizonY);
            ctx.quadraticCurveTo(80, horizonY - 18, 180, horizonY - 30);
            ctx.quadraticCurveTo(300, horizonY - 40, width, horizonY - 10);
            ctx.lineTo(width, horizonY);
            ctx.closePath();
            ctx.fill();

            // 3. 砂漠の大地 (サンドゴールドのグラデーション)
            const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
            groundGrad.addColorStop(0, '#c78f40');
            groundGrad.addColorStop(0.4, '#ba7f32');
            groundGrad.addColorStop(1, '#945f21');
            ctx.fillStyle = groundGrad;
            ctx.fillRect(0, horizonY, width, height - horizonY);

            // 砂紋 (風紋のレトロドット横縞)
            ctx.fillStyle = 'rgba(92, 53, 14, 0.25)';
            for (let y = horizonY + 12; y < height; y += 14) {
                const waveOffset = Math.sin(y * 0.25) * 18;
                const thickness = Math.floor((y - horizonY) / 45) + 1;
                ctx.fillRect(20 + waveOffset, y, width - 40, thickness);
            }
            // ハイライト砂紋
            ctx.fillStyle = 'rgba(255, 220, 150, 0.2)';
            for (let y = horizonY + 18; y < height; y += 14) {
                const waveOffset = Math.cos(y * 0.25) * 18;
                ctx.fillRect(30 + waveOffset, y, width - 60, 1);
            }

        } else if (mapId === 'dungeon' || mapId === 'dungeon2') {
            // =========================
            // 🪨 洞窟・迷宮バトル背景
            // =========================
            const isFire = (mapId === 'dungeon2'); // 火山の迷宮判定

            // 1. 暗闇の岩肌壁
            const wallGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
            wallGrad.addColorStop(0, '#0a0812');
            wallGrad.addColorStop(1, isFire ? '#241010' : '#181622');
            ctx.fillStyle = wallGrad;
            ctx.fillRect(0, 0, width, horizonY);

            // ゴツゴツした石壁ブロック
            ctx.fillStyle = isFire ? '#361818' : '#282436';
            for (let y = 10; y < horizonY; y += 28) {
                const shift = ((y / 28) % 2) * 35;
                for (let x = -20; x < width + 20; x += 70) {
                    ctx.fillRect(x + shift + 2, y + 2, 66, 24);
                }
            }
            // 鍾乳石 / 垂れ壁の影
            ctx.fillStyle = '#0a0812';
            for (let i = 0; i < 8; i++) {
                const sx = i * 65 + 10;
                const sl = 25 + (i % 3) * 18;
                ctx.beginPath();
                ctx.moveTo(sx, 0);
                ctx.lineTo(sx + 20, 0);
                ctx.lineTo(sx + 10, sl);
                ctx.closePath();
                ctx.fill();
            }

            // 松明の炎の明かり (左右)
            const torchPositions = [50, width - 50];
            torchPositions.forEach(tx => {
                // 壁掛け燭台
                ctx.fillStyle = '#594433';
                ctx.fillRect(tx - 3, horizonY - 75, 6, 20);
                // 炎の光輪
                const lightGrad = ctx.createRadialGradient(tx, horizonY - 80, 5, tx, horizonY - 80, 45);
                lightGrad.addColorStop(0, isFire ? 'rgba(255, 120, 40, 0.65)' : 'rgba(255, 180, 50, 0.55)');
                lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                ctx.fillStyle = lightGrad;
                ctx.beginPath();
                ctx.arc(tx, horizonY - 80, 45, 0, Math.PI * 2);
                ctx.fill();
                // 芯
                ctx.fillStyle = '#ffeedd';
                ctx.fillRect(tx - 2, horizonY - 82, 4, 6);
            });

            // 2. 地面 (冷たい洞窟石畳 / 溶岩フロア)
            const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
            groundGrad.addColorStop(0, isFire ? '#2b1414' : '#201d26');
            groundGrad.addColorStop(1, isFire ? '#4a1515' : '#14121a');
            ctx.fillStyle = groundGrad;
            ctx.fillRect(0, horizonY, width, height - horizonY);

            // 石畳の目地ライン
            ctx.strokeStyle = isFire ? 'rgba(255, 80, 30, 0.28)' : 'rgba(10, 8, 16, 0.65)';
            ctx.lineWidth = 2;
            for (let y = horizonY + 16; y < height; y += 22) {
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
                ctx.stroke();
            }

        } else if (mapId === 'dungeon3') {
            // =========================
            // 🏰 竜王の魔城バトル背景 (第3章)
            // =========================
            // 1. 漆黒と深紫の魔界の闇
            const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
            skyGrad.addColorStop(0, '#08020e');
            skyGrad.addColorStop(0.6, '#180a29');
            skyGrad.addColorStop(1, '#2c0f3d');
            ctx.fillStyle = skyGrad;
            ctx.fillRect(0, 0, width, horizonY);

            // 禍々しい魔界の月・赤い邪眼光
            const moonGrad = ctx.createRadialGradient(width / 2, 85, 8, width / 2, 85, 75);
            moonGrad.addColorStop(0, 'rgba(255, 30, 30, 0.45)');
            moonGrad.addColorStop(0.5, 'rgba(140, 15, 60, 0.25)');
            moonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = moonGrad;
            ctx.beginPath();
            ctx.arc(width / 2, 85, 75, 0, Math.PI * 2);
            ctx.fill();

            // 左右の黒曜石の巨大城柱
            const colWidth = 48;
            [12, width - colWidth - 12].forEach(cx => {
                // 柱本体
                ctx.fillStyle = '#1c152b';
                ctx.fillRect(cx, 0, colWidth, horizonY);
                // 柱ハイライト
                ctx.fillStyle = '#392957';
                ctx.fillRect(cx + 6, 0, 8, horizonY);
                // 柱の溝
                ctx.fillStyle = '#0d0817';
                ctx.fillRect(cx + 20, 0, 6, horizonY);
                ctx.fillRect(cx + 34, 0, 6, horizonY);
                // 柱頭装飾
                ctx.fillStyle = '#611631';
                ctx.fillRect(cx - 4, 18, colWidth + 8, 8);
                ctx.fillRect(cx - 2, horizonY - 26, colWidth + 4, 8);
            });

            // 2. 地面 (紫灰色の魔界大理石 ＋ 中央の血の真紅カーペット)
            const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
            groundGrad.addColorStop(0, '#1c1726');
            groundGrad.addColorStop(1, '#0e0b14');
            ctx.fillStyle = groundGrad;
            ctx.fillRect(0, horizonY, width, height - horizonY);

            // 中央の血染め真紅カーペット (遠近パース)
            ctx.fillStyle = '#660808';
            ctx.beginPath();
            ctx.moveTo(width / 2 - 45, horizonY);
            ctx.lineTo(width / 2 + 45, horizonY);
            ctx.lineTo(width / 2 + 130, height);
            ctx.lineTo(width / 2 - 130, height);
            ctx.closePath();
            ctx.fill();

            // カーペットの金・黒縁取り
            ctx.strokeStyle = '#380614';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(width / 2 - 45, horizonY);
            ctx.lineTo(width / 2 - 130, height);
            ctx.moveTo(width / 2 + 45, horizonY);
            ctx.lineTo(width / 2 + 130, height);
            ctx.stroke();

        } else {
            // =========================
            // 🌲 草原バトル背景 (デフォルト / 第1章フィールド)
            // =========================
            // 1. 青空 (爽快な空色グラデーション)
            const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
            skyGrad.addColorStop(0, '#2e66b8');
            skyGrad.addColorStop(0.65, '#5c97d6');
            skyGrad.addColorStop(1, '#9bc5eb');
            ctx.fillStyle = skyGrad;
            ctx.fillRect(0, 0, width, horizonY);

            // 白いドット雲
            ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
            // 雲1
            ctx.fillRect(60, 45, 80, 14);
            ctx.fillRect(75, 36, 50, 10);
            ctx.fillRect(95, 28, 25, 8);
            // 雲2
            ctx.fillRect(280, 70, 110, 16);
            ctx.fillRect(305, 58, 65, 12);

            // 2. 遠景の緑の山並み
            // 奥の山 (淡い青緑)
            ctx.fillStyle = '#417a66';
            ctx.beginPath();
            ctx.moveTo(0, horizonY);
            ctx.lineTo(70, horizonY - 45);
            ctx.lineTo(160, horizonY - 15);
            ctx.lineTo(260, horizonY - 55);
            ctx.lineTo(370, horizonY - 20);
            ctx.lineTo(width, horizonY - 40);
            ctx.lineTo(width, horizonY);
            ctx.closePath();
            ctx.fill();

            // 手前の山 (深い緑)
            ctx.fillStyle = '#2f6336';
            ctx.beginPath();
            ctx.moveTo(0, horizonY);
            ctx.lineTo(110, horizonY - 32);
            ctx.lineTo(200, horizonY - 8);
            ctx.lineTo(310, horizonY - 38);
            ctx.lineTo(width, horizonY - 12);
            ctx.lineTo(width, horizonY);
            ctx.closePath();
            ctx.fill();

            // 3. 草原の大地 (みずみずしいグリーングラデーション)
            const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
            groundGrad.addColorStop(0, '#3f8c35');
            groundGrad.addColorStop(0.35, '#4aa63e');
            groundGrad.addColorStop(1, '#337a2b');
            ctx.fillStyle = groundGrad;
            ctx.fillRect(0, horizonY, width, height - horizonY);

            // 草原のレトロドット芝生テクスチャ
            ctx.fillStyle = 'rgba(28, 74, 22, 0.35)';
            for (let y = horizonY + 8; y < height; y += 12) {
                const step = (Math.floor(y / 12) % 2) * 14;
                for (let x = 10 + step; x < width - 10; x += 28) {
                    ctx.fillRect(x, y, 6, 2);
                }
            }
            ctx.fillStyle = 'rgba(128, 224, 110, 0.3)';
            for (let y = horizonY + 14; y < height; y += 12) {
                const step = ((Math.floor(y / 12) + 1) % 2) * 14;
                for (let x = 16 + step; x < width - 10; x += 28) {
                    ctx.fillRect(x, y, 4, 2);
                }
            }
        }

        ctx.restore();
    }

    getCharacterPattern(type, dir, walkFrame) {
        // 勇者
        if (type === 'hero') {
            const pal = this.PAL.hero;
            if (dir === 'down') {
                const leg = walkFrame === 0 ? "....0770..0880.." : "..0880..0770....";
                return {
                    pal,
                    data: [
                        "...0003333000...",
                        "..033111111330..",
                        "..031222222130..",
                        ".00122444422100.",
                        ".01244044044210.",
                        ".01244444444210.",
                        "..012440044210..",
                        "...0114444110...",
                        "..051111111150..",
                        ".05512222221550.",
                        ".05612222221650.",
                        ".06612222221660.",
                        "..061111111160..",
                        "...0011111100...",
                        leg,
                        leg
                    ]
                };
            } else if (dir === 'up') {
                const leg = walkFrame === 0 ? "....0770..0880.." : "..0880..0770....";
                return {
                    pal,
                    data: [
                        "...0003333000...",
                        "..033111111330..",
                        "..031222222130..",
                        ".00122222222100.",
                        ".01222222222210.",
                        ".01222222222210.",
                        "..012222222210..",
                        "...0111111110...",
                        "..055555555550..",
                        ".05555555555550.",
                        ".05555555555550.",
                        ".05555555555550.",
                        "..055555555550..",
                        "...0055555500...",
                        leg,
                        leg
                    ]
                };
            } else if (dir === 'left') {
                const leg = walkFrame === 0 ? "...0770..0880..." : "..0880....0770..";
                return {
                    pal,
                    data: [
                        "....0033300.....",
                        "...033111130....",
                        "..0312222210....",
                        ".00122444210....",
                        ".01240444210....",
                        ".01244444210....",
                        "..0124004210....",
                        "...01144110.....",
                        "..051111110.....",
                        ".05512222160....",
                        ".055122221660...",
                        ".056122221660...",
                        "..0611111160....",
                        "...00111100.....",
                        leg,
                        leg
                    ]
                };
            } else {
                const leg = walkFrame === 0 ? "...0880..0770..." : "..0770....0880..";
                return {
                    pal,
                    data: [
                        ".....0033300....",
                        "....031111330...",
                        "....0122222130..",
                        "....01244422100.",
                        "....01244404210.",
                        "....01244444210.",
                        "....0124004210..",
                        ".....01144110...",
                        ".....011111150..",
                        "....06122221550.",
                        "...066122221550.",
                        "...066122221650.",
                        "....0611111160..",
                        ".....00111100...",
                        leg,
                        leg
                    ]
                };
            }
        }

        // 王様
        if (type === 'king') {
            const f = walkFrame || 0;
            return {
                pal: this.PAL.king,
                data: f === 0 ? [
                    "...010010010....",
                    "..01211211210...",
                    "..01222222210...",
                    ".0012111112100..",
                    ".0123333333210..",
                    ".0133033303310..",
                    ".0133333333310..",
                    "..04444444440...",
                    "..04444444440...",
                    ".05544444444550.",
                    "0565111111115650",
                    "0565121111215650",
                    "0565122222215650",
                    "0565121111215650",
                    ".05511111111550.",
                    "..000000000000.."
                ] : [
                    "...010010010....",
                    "..01211211210...",
                    "..01222222210...",
                    ".0012111112100..",
                    ".0123333333210..",
                    ".0133033303310..",
                    ".0133333333310..",
                    "..04444444440...",
                    "..04444444440...",
                    ".05544444444550.",
                    "0565111111115650",
                    "0565121111215650",
                    "0565122222215650",
                    ".05612111121650.",
                    "0550111111110550",
                    "000..000000..000"
                ]
            };
        }

        // 兵士
        if (type === 'guard') {
            const f = walkFrame || 0;
            return {
                pal: this.PAL.guard,
                data: f === 0 ? [
                    "....0000000.....",
                    "...012232210...2",
                    "..01233332210..2",
                    ".0012222222100.2",
                    ".0124444444210.2",
                    ".0124044404210.2",
                    ".0124444444210.2",
                    "..01240004210..2",
                    "..0112222110...2",
                    ".051122221150..2",
                    ".051233332150..2",
                    ".051233332150.02",
                    "..0123333210..02",
                    "..0111111110..02",
                    "..0770..0770..02",
                    "..0000..0000..00"
                ] : [
                    "....0000000....2",
                    "...012232210...2",
                    "..01233332210..2",
                    ".0012222222100.2",
                    ".0124444444210.2",
                    ".0124044404210.2",
                    ".0124444444210.2",
                    "..01240004210..2",
                    "..0112222110...2",
                    ".051122221150..2",
                    ".051233332150..2",
                    ".051233332150.02",
                    "..0123333210..02",
                    "..0111111110..02",
                    ".0770....0770.02",
                    ".0000....0000.00"
                ]
            };
        }

        // 町娘
        if (type === 'npc1') {
            const f = walkFrame || 0;
            return {
                pal: this.PAL.npc1,
                data: f === 0 ? [
                    "...00111100.....",
                    "..0122222210....",
                    "..0221111220....",
                    ".002133331200...",
                    ".012303303210...",
                    ".012333333210...",
                    "..0233003320....",
                    "...01333310.....",
                    "..0055555500....",
                    ".015666666510...",
                    ".015666666510...",
                    ".015666666510...",
                    "..0566666650....",
                    "..0555555550....",
                    "...0330..0330...",
                    "...0000..0000..."
                ] : [
                    "...00111100.....",
                    "..0122222210....",
                    "..0221111220....",
                    ".002133331200...",
                    ".012303303210...",
                    ".012333333210...",
                    "..0233003320....",
                    "...01333310.....",
                    "..0055555500....",
                    "0156666666510...",
                    "0156666666510...",
                    ".015666666510...",
                    "..0566666650....",
                    "..0555555550....",
                    "..0330....0330..",
                    "..0000....0000.."
                ]
            };
        }

        // 宿屋の主人
        if (type === 'npc2') {
            const f = walkFrame || 0;
            return {
                pal: this.PAL.npc2,
                data: f === 0 ? [
                    "...00555500.....",
                    "..0566666650....",
                    "..0665555660....",
                    ".005333333500...",
                    ".053033330350...",
                    ".053333333350...",
                    "..0333553330....",
                    "...05333350.....",
                    "..0011111100....",
                    ".011444444110...",
                    ".011444444110...",
                    ".011444444110...",
                    "..0144444410....",
                    "..0111111110....",
                    "...0550..0550...",
                    "...0000..0000..."
                ] : [
                    "...00555500.....",
                    "..0566666650....",
                    "..0665555660....",
                    ".005333333500...",
                    ".053033330350...",
                    ".053333333350...",
                    "..0333553330....",
                    "...05333350.....",
                    "..0011111100....",
                    "01144444444110..",
                    "01144444444110..",
                    ".011444444110...",
                    "..0144444410....",
                    "..0111111110....",
                    "..0550....0550..",
                    "..0000....0000.."
                ]
            };
        }

        // 老人 / 大臣
        if (type === 'oldman' || type === 'minister') {
            const f = walkFrame || 0;
            return {
                pal: this.PAL.oldman,
                data: f === 0 ? [
                    "...00333300.....",
                    "..0333333330....",
                    "..0331111330....",
                    ".001444444100...",
                    ".034044440430...",
                    ".034444444430...",
                    "..0344334430....",
                    "...03333330.....",
                    "..0066666600....",
                    ".07666666660....",
                    ".076666666607...",
                    ".076666666607...",
                    "..06666666607...",
                    "..06666666607...",
                    "...0550..05507..",
                    "...0000..000007."
                ] : [
                    "...00333300.....",
                    "..0333333330....",
                    "..0331111330....",
                    ".001444444100...",
                    ".034044440430...",
                    ".034444444430...",
                    "..0344334430....",
                    "...03333330.....",
                    "..0066666600....",
                    ".076666666607...",
                    ".076666666607...",
                    "..06666666607...",
                    "..06666666607...",
                    "..06666666607...",
                    "..0550....05507.",
                    "..0000....000007"
                ]
            };
        }

        // マップ上のボスドラゴン (16x16 スプライト)
        if (type === 'dragon') {
            const f = walkFrame || 0;
            return {
                pal: this.PAL.mapDragon,
                data: f === 0 ? [
                    ".0440......0440.",
                    ".01240000004210.",
                    "..012333333210..",
                    ".00123533532100.",
                    "0101233333321010",
                    "0211222222221120",
                    ".02233444433220.",
                    "..023444444320..",
                    ".00234400443200.",
                    "0122344444432210",
                    "0123334444333210",
                    ".01233333333210.",
                    "..001233332100..",
                    "...0122332210...",
                    "...0110..0110...",
                    "...0000..0000..."
                ] : [
                    "0440........0440",
                    "0124000000004210",
                    ".01233333333210.",
                    ".00123533532100.",
                    "0101233333321010",
                    "0211222222221120",
                    ".02233444433220.",
                    "..023444444320..",
                    ".00234400443200.",
                    "0122344444432210",
                    "0123334444333210",
                    ".01233333333210.",
                    "..001233332100..",
                    "..012233332210..",
                    "..0110....0110..",
                    "..0000....0000.."
                ]
            };
        }

        // マップ上のボスゴーレム (16x16 スプライト)
        if (type === 'golem') {
            const f = walkFrame || 0;
            return {
                pal: ['#000000', '#482018', '#683020', '#a85838', '#c09058', '#f82020', '#d8a870', '#181008'],
                data: f === 0 ? [
                    "....00333300....",
                    "...0344444430...",
                    "..034466664430..",
                    "..034504405430..",
                    "..013444444310..",
                    ".00123333332100.",
                    ".01234444443210.",
                    ".01244444444210.",
                    "0122441111442210",
                    "0123441221443210",
                    ".01234444443210.",
                    "..001233332100..",
                    "...0123333210...",
                    "...0122442210...",
                    "...0110..0110...",
                    "...0000..0000..."
                ] : [
                    "....00333300....",
                    "...0344444430...",
                    "..034466664430..",
                    "..034504405430..",
                    "..013444444310..",
                    ".00123333332100.",
                    ".01234444443210.",
                    ".01244444444210.",
                    "0122441111442210",
                    "0123441221443210",
                    ".01234444443210.",
                    "..001233332100..",
                    "...0123333210...",
                    "..012244442210..",
                    "..0110....0110..",
                    "..0000....0000.."
                ]
            };
        }

        return null;
    }

    drawCharacter(ctx, type, dir, walkFrame, x, y) {
        const key = `char_${type}_${dir}_${walkFrame}`;
        if (!this.cache[key]) {
            const pat = this.getCharacterPattern(type, dir, walkFrame);
            if (pat) {
                this.cache[key] = this.buildPattern(pat.pal, pat.data, 2);
            }
        }
        if (this.cache[key]) {
            ctx.drawImage(this.cache[key], x, y, this.tileSize, this.tileSize);
        }
    }

    // --- 超高精細 48x48 / 64x64 戦闘モンスターピクセルアート ---
    getMonsterPattern(enemyId) {
                // --- SLIME (精密マスク抽出・32x32ドット絵) ---
        if (enemyId === 'slime') {
            return {
                pal: ['#000000', '#2060d0', '#2060e0', '#2050d0', '#f0f0f0', '#103080', '#70a0d0', '#70a0e0', '#1040b0', '#2050c0', '#204090', '#3070e0', '#70b0e0', '#6090d0'],
                scale: 4,
                data: [
                    "...............c................",
                    "..............6b6...............",
                    "..............d2d...............",
                    "..............737...............",
                    ".............6b1b6..............",
                    ".............72b27..............",
                    "............cb2b2bc.............",
                    "...........c72bbb27c............",
                    "..........c71b22bb1bc...........",
                    "........d6b1b22222b1bda.........",
                    ".......7db1b2222222bc7b7........",
                    ".....6db122222222b2d4447d6......",
                    "....cb222222222222227444cbc.....",
                    "...d11b2222bb22222bb2bc44cb6....",
                    "...d8b222b222b222b22222c4417....",
                    "..da1b22b95559b1b95558b2772bc...",
                    ".ad8b22b9a444a9b9a444a9b1c4b7a..",
                    ".c98b22ba44644aba44644ab2c4bd7..",
                    ".ca9b21ba46064aba46064ab1222bc..",
                    ".ca8b22ba44d44aba44d44ab2222bc..",
                    ".ca9b22b1544451b1544451b22b2bc..",
                    ".ca8b222b9aa53b1b35aa9b22b1b1c..",
                    ".ca512221b91bb121bb19b222217bc..",
                    ".9d59b12b1059222229501b221bdd9..",
                    "..7aa1b122a005555500a222217dd...",
                    "...d5a1b222a0000000a222b1ddd....",
                    "...cd5a91bbb29aaa92bb1199ddc....",
                    "....cda5a891112221198a55adc.....",
                    ".....d6daa55555555555ab7cd......",
                    "......0accd9aaaaaaa9ccca0.......",
                    "........0009d666666679000.......",
                    "...........00000000000.........."
                ]
            };
        }
                                // --- DRACKY (デザイン完全維持・64x64超高密度ピクセルアート) ---
        if (enemyId === 'dracky') {
            return {
                pal: ['#000000', '#251038', '#381850', '#482068', '#582880', '#682878', '#7840b0', '#884080', '#904080', '#c00808', '#f84040', '#e078a0', '#ffffff', '#a060c0', '#d0a0f0', '#180828'],
                scale: 2,
                data: [
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "...................000....................000...................",
                    "..................0000....................0000..................",
                    ".............00000640......................04600000.............",
                    "...........00032f3440..0000..........0000..0643f13000...........",
                    ".........0001f112f140..03300........06330..041f211f1000.........",
                    ".......000f123221f120..085200.0000.062580..021f121321f000.......",
                    "......0011223221f1f10..0b82300666000428b0..01f2f121232f100......",
                    ".....00f2235511f21ff0..0bb236d66664422bb0..0ff12f1125532f00.....",
                    "....00f2235522f2321f00..5814666664444f85..00f1122f2135553f00....",
                    "...00f2255552113321110...03312466422320...0112213112155552f00...",
                    "..00f235555211353113f00..04999244299920..00f211153121355552f00..",
                    "..0f22555552125531122f0..029ba9229ba910..0f23211552121555552f0..",
                    ".00235555531135531122f000029a992299a910000125211553111355555200.",
                    "00000005552125553113321131399994399992f1112252115552112350000000",
                    "000...0073113555321353211114223431f12fff122552215553111000...000",
                    "........03f155555213553211f14221f113ff112255511355552f10........",
                    "........00100005521355532121f121121ff2122355511350000100........",
                    ".........000..005312555532262ff11ff221223555311000..000.........",
                    ".........0......001155553116643222322f2235552100......0.........",
                    ".................001500002166664444321200005200.................",
                    "..................000...0004666644422000...000..................",
                    "...................0......004664443200......0...................",
                    "...........................0144443210...........................",
                    "...........................0112222110...........................",
                    "...........................00001f0000...........................",
                    "...........................00.0000.00...........................",
                    "...............................00...............................",
                    "...............................00...............................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................"
                ]
            };
        }
                                // --- SKELETON (元画像忠実スキャン・48x48ドット絵) ---
        if (enemyId === 'skeleton') {
            return {
                pal: ['#000000', '#e0e0c0', '#202020', '#808070', '#606060', '#303030', '#404040', '#909080', '#505050', '#b0b0a0', '#707060', '#a0a090', '#505040', '#102020', '#606050'],
                scale: 3,
                data: [
                    ".....................2444448....................",
                    "....................a711111935..................",
                    "...................a91111111192.................",
                    "..................2711111111116.................",
                    "..................411111111111b2................",
                    "..................411111111111b2................",
                    "..................47111111111ab2................",
                    "..................87177111b79732................",
                    "..................2ba..617..296.................",
                    "...................36.2.1e.5.b..................",
                    "..................299cc933e631a.................",
                    "............4......89111.3111b..................",
                    "...........3b.......25b191185...................",
                    "...........b9........8889a725...................",
                    "..........5992....2..b6e.623c..2................",
                    "..........4145...5998c99799b.5998...............",
                    "..........4182..662.78e99972ab.258..............",
                    "..........4182..b1356eae22e3ac53192.............",
                    "..........4182..7152735637e6a9.6b92.............",
                    "..........4182.29a.cc497197936a.51a.............",
                    "..........4185.818.6734819e4ab52.b92............",
                    "..........4182.a9.234886198c8875.618............",
                    "...........b82617..6b99919b9b78...b16...........",
                    "...........b423b3.2a5.4b377a2.a5..3b3...........",
                    "...........b72435..53b95262b978...54a...........",
                    "...........b72bae...645.372248....c692..........",
                    "...........b72526.......6a........e6ba..........",
                    "...........b7c3.2...235.83..63....538a..........",
                    "..........cc6355...2bb3279537b7....76a..........",
                    ".........39be522...29b8888367b7....b64..........",
                    ".........cc5223.....493.478693d....c34..........",
                    "..........d3b67...2ea318.259b366..c6996.........",
                    "..........54582...511a5b9796c114..74113.........",
                    "...........a38.....bb2c866ca.a92.5e5997.........",
                    "............78....514..5..22.51e..23a37.........",
                    "............5c2...315.........9b2.53a4..........",
                    "............7c...e1b..........a17.52c...........",
                    "............2....4792.........b9a2..............",
                    "................29b6..........5395..............",
                    ".................a772.........737...............",
                    "..................732.........735...............",
                    "..................b652......2.4a5...............",
                    "................2e22c2......2c22e2..............",
                    ".................ccc6........5ccc...............",
                    "..................ec5........5ce2...............",
                    ".................2ce6........56e5...............",
                    "...............2caae65......256eac5.............",
                    "...............eaac652......256caaa............."
                ]
            };
        }
        // --- WIZARD (まほうつかい 精密スキャンコード) ---
        if (enemyId === 'wizard') {
            return {
                pal: ['#000000', '#6000a0', '#500090', '#9000f0', '#600090', '#200040', '#400080', '#603010', '#201000', '#400070', '#202020', '#504000', '#e0b010', '#200050', '#300070'],
                scale: 3,
                data: [
                    "...................................bcccb........",
                    "..................1112d...........b7...cb.......",
                    "...............2111111125.......bc7.....ccb.....",
                    ".............9246111112225......c...aaa...c.....",
                    "...........d265911111112265....bc..e133e..cb....",
                    "...........ee59111111111265...bc..e133c3e..c....",
                    "...........5.d1111777741169...cc.a1113331a.c....",
                    ".............61117bbbb74126d..cc.a1211121a.c....",
                    "............d1117b....874122..bc.ae26666e.bc....",
                    "............611c7......87411d..bb.ae222e..cb....",
                    "...........d11c7.aaaaaa.87412...b.7aaaaa7ab.....",
                    "...........91c7.aaaaaaaa.8c41....77...a778.c....",
                    "..........521cbe6aaaaaaa6ac419...77a.a778.cb....",
                    "..........d1c7.2ccaaaa4c3a8c41....777778788.....",
                    "..........d77..a1c2a.a33e..ac4.....7778.........",
                    "..........dc7..............ac4.....8778.........",
                    "..........dc7a............aac4.......77a........",
                    "...........dc7a..........aac4.....7888778.......",
                    "..........5.dc77a.......aac4555....778.77.......",
                    "........5231d.9ccb.....7c7556335....a7a77.......",
                    ".......7333331e59ca..a77d5233331b...7777........",
                    ".......ccc33333157666697933333cc7..a777.........",
                    "........57cc13333c77777433331c.55..877..........",
                    ".......52957bc433344cc133347b.565...77..........",
                    ".......2146d.bbcc3333333c7b.5d21d9b.77..........",
                    "......d11126d5.bccccccccc855916d1cb.8...........",
                    "......212219d9d.bbbbbbbb85e5e121c77a777a........",
                    ".....d1119d5526dd7.dd5b7de9.e413ca7.77c7........",
                    ".....41112d.52299c.99db7926.d113ca77ccc7........",
                    ".....111116552144c.332b7416.d613c...a7ca........",
                    "....9333332552111c.331bc116..e13c..7ccca........",
                    "....33cc3315d2111c.331bc116..e63c...............",
                    "....3ccccc39d2c41c.99dbc776...93c...78..........",
                    "....c....7cb52c41c.96dbc1c75..93c...78..........",
                    ".....7ccc7..52c41c.13ebc1c79..d3c...7a..........",
                    ".....cccc7..52c41c.331bc1c46...3c...77..........",
                    ".....cccac7.d2c41c.331bc17465..1c8.87a..........",
                    ".....c7ca77561111c.331bc11129...4cb878..........",
                    ".....777c77521114753317741116....7b878..........",
                    "......7a77.d2111c.63315bc11165.....878..........",
                    "..........561111c.63335b711129.....878..........",
                    "..........5217c4c.63315b74c416.....878..........",
                    "..........941cc1c.63315bc4c412d.....7a..........",
                    ".........911144cc.c3317bc444112d....77..........",
                    ".........7ccccccc.7cccabccccccce...878..........",
                    "........b788888cc.63315bcb88888c...878..........",
                    "..........7cc7....cccc7....7cc......78..........",
                    "..........7cccca.........7cccc......8..........."
                ]
            };
        }
                                // --- GOLEM (完全タイト切り抜き・ふち保持・48x48精密ドット絵) ---
        if (enemyId === 'golem') {
            return {
                pal: ['#000000', '#201010', '#482018', '#683020', '#804028', '#a85838', '#b86038', '#c08850', '#c09058', '#d8a870', '#283810', '#405820', '#c00808', '#f82020', '#f8f8f8', '#181008'],
                scale: 3,
                data: [
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "....................3557532.....................",
                    "..21........2.......3456432.......2........12...",
                    ".255751....57633f1324754543231f34774....157552..",
                    ".53453242.1555462552f24242f1552655541.24235435..",
                    "253553392.454b433751f22222f1242344354.293355352.",
                    "44574246..55565f474232431122254156544..64247543.",
                    "54454211..1135524bb254434452a43255311..11245445.",
                    "447521f23f55311375414466643f365311477f43f125744.",
                    "234433134b555311544212232212344f14555b741334432.",
                    ".22124242453b42044442000ff14b43024b265b4242122..",
                    "..222136355232..4655655a3556454..242542652221...",
                    "...2222236412f..f22233312332a2f..f2146344222....",
                    "....12223442f....23aa4b4432a32....f2444aa21.....",
                    ".....f232f1......245a666662441......11332.......",
                    "........0.......f333234343a422f.......0.........",
                    "................353365525553342.................",
                    "...............57552144454125775................",
                    "..............444533f3555204375331..............",
                    ".............4773232f.....f23337761.............",
                    ".............33221f.........112443f.............",
                    "............1644432.........2333a33.............",
                    "............f434421.........1344342.............",
                    "...........245552a3f.......f22244553............",
                    "..........f34432311111111111112333441...........",
                    ".........f1f111ff11111111111111f111ff1..........",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................",
                    "................................................"
                ]
            };
        }
                                // --- DRAGON (手作業彫り込み復元・64x64精密ドット絵) ---
        if (enemyId === 'dragon') {
            return {
                pal: ['#000000', '#002818', '#004030', '#006830', '#008838', '#20b810', '#30e018', '#805000', '#d09800', '#f8c020', '#f8e898', '#c00000', '#f81010', '#ff6020', '#ffffff', '#081810'],
                scale: 2,
                data: [
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "..................000...0..............0...000..................",
                    ".................0500...00.....00.....00...0050.................",
                    "...............00030....050..0000....050....03000...............",
                    "..............055400.....00.001300...00.....025550..............",
                    "............0553450......050055320..050.....05543550............",
                    "...........053f2350.......051453300050.......0532f350...........",
                    ".........0001112130....0..003113211300..0....03121f1500.........",
                    "........05313221120....00..0553322450..00....0211212f350........",
                    ".......0012412fff20.....0000155533410000.....02fff2121100.......",
                    "......00f2431212110.....0422f354353f2240.....0112121231f00......",
                    ".....002334332222f00....05324f3333f21350....00f222232532100.....",
                    "....00f3345332311110....00f35ff11ff32f00....0311132333532f00....",
                    "....0f334534233111150....03775552347130....051211342524542f0....",
                    "...002335533245112f40....00773554437700....04f211252333454200...",
                    "..001335653235511211000...007f2541f700...000112111542333554100..",
                    "..01334553124511132f14500..0177217710..00531f25212151133555310..",
                    ".002335553234651143211240000737bb737000032112252124132233555200.",
                    ".02334555323164114422212f737d73ab317232121222462124512323555320.",
                    ".0233555512155511352222fcdddd14dd4171353f2222552134551133455520.",
                    "00334555311355521254222c7.9a893223877246312245511345531233555300",
                    "1233565531345552124422fd7.dd8887777887243f2235511345541133555411",
                    "1230055511345554f2231f37ddc77777777777f452f1355f2345541213055521",
                    "1200.00122356565f1f73124ff8aaaa88aaa97f24213313f3356551f300.0531",
                    "100...05320000051f221341f77787788778777f143122f10000062100...001",
                    "00.....0000....000722137f7a97aaaaa97897f731227000....0000.....00",
                    "0.......00.......000000017777777777777710000000.......00.......0",
                    "0.......00.......00..0431f7aaaaaaaa977f1340..00.......00.......0",
                    "........0...........066417987888887778714660....0......0........",
                    "....................55541f899999998888f14555...00...............",
                    "....................05432f777777777777f234500.000...............",
                    "....................00221178777777778711222200000...............",
                    ".....................01f220f78888887f022f1012300................",
                    "...................0002333000777777000333231300.................",
                    "..................777070000...0770...000070777..................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................",
                    "................................................................"
                ]
            };
        }
        return null;
    }

    drawMonster(ctx, enemyId, x, y, size = 160) {
        const enemyData = (typeof ENEMIES !== 'undefined' && ENEMIES[enemyId]) ? ENEMIES[enemyId] : {};
        const baseSprite = enemyData.sprite || enemyId;
        const img = this.loadMonsterImage(baseSprite) || this.loadMonsterImage(enemyId);
        
        ctx.save();
        ctx.imageSmoothingEnabled = false;

        // 色違い・ボスのフィルタ演出
        if (enemyData.tint === 'red') {
            ctx.filter = 'hue-rotate(140deg) saturate(2.2)'; // 赤系 (スライムベス、レッドドラゴン)
        } else if (enemyData.tint === 'gold') {
            ctx.filter = 'hue-rotate(60deg) saturate(2.5) brightness(1.2)'; // 金系 (メイジドラキー、ゴールドマン)
        } else if (enemyData.tint === 'purple') {
            ctx.filter = 'hue-rotate(260deg) saturate(1.8)'; // 紫系 (しりょうのきし)
        } else if (enemyData.tint === 'dark') {
            ctx.filter = 'hue-rotate(290deg) brightness(0.8) contrast(1.4)'; // 闇系 (だいまどう)
        } else if (enemyData.tint === 'black') {
            ctx.filter = 'grayscale(100%) brightness(0.6) contrast(1.6)'; // 漆黒系 (あくまのきし)
        } else if (enemyData.tint === 'boss') {
            ctx.filter = 'hue-rotate(230deg) saturate(2) contrast(1.5) drop-shadow(0 0 12px #ff0055)'; // 大ボス真・竜王 (禍々しい暗黒オーラ)
        }

        if (img && img.complete && img.naturalWidth > 0) {
            const aspect = img.naturalHeight / img.naturalWidth;
            const drawW = size;
            const drawH = size * aspect;
            ctx.drawImage(img, x, y, drawW, drawH);
        } else {
            // パターンからのフォールバック描画
            const patKey = `mon_pat_${baseSprite}`;
            if (!this.cache[patKey]) {
                const pat = this.getMonsterPattern(baseSprite) || this.getMonsterPattern(enemyId);
                if (pat) {
                    this.cache[patKey] = this.buildPattern(pat.pal, pat.data, 1);
                }
            }
            if (this.cache[patKey]) {
                const patCanvas = this.cache[patKey];
                const aspect = patCanvas.height / patCanvas.width;
                ctx.drawImage(patCanvas, x, y, size, size * aspect);
            }
        }
        ctx.restore();
    }

    drawWindow(ctx, x, y, width, height) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(x, y, width, height);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 2, y + 2, width - 4, height - 4);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 5, y + 5, width - 10, height - 10);
    }
}

const gfx = new GraphicsEngine();
