// 高品質BGMオーディオプレイヤー ＆ ウォーム効果音エンジン (Web Audio API 完全統合版)
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.bgmGain = null;
        this.currentBgmType = null;
        this.currentBgmSource = null;
        this.isMuted = false;
        this.bgmVolume = 0.18; // BGMの心地よい音量
        this.audioBuffers = {}; // url -> AudioBuffer (デコード済みキャッシュ)
        this.loadingPromises = {}; // url -> Promise (重複ロード防止)
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.setValueAtTime(1.6, this.ctx.currentTime); // 効果音全体をパワフルに増幅
            this.masterGain.connect(this.ctx.destination);

            this.bgmGain = this.ctx.createGain();
            this.bgmGain.gain.setValueAtTime(this.isMuted ? 0 : this.bgmVolume, this.ctx.currentTime);
            this.bgmGain.connect(this.masterGain);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // 音源ファイルを fetch してデコード（Service Workerのキャッシュから通常取得）
    async loadAudioBuffer(url) {
        if (this.audioBuffers[url]) {
            return this.audioBuffers[url];
        }
        if (this.loadingPromises[url]) {
            return await this.loadingPromises[url];
        }

        this.loadingPromises[url] = (async () => {
            try {
                this.init();
                const res = await fetch(url);
                if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
                const arrayBuffer = await res.arrayBuffer();
                const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
                this.audioBuffers[url] = audioBuffer;
                return audioBuffer;
            } catch (err) {
                console.warn(`[SoundEngine] Failed to load ${url}:`, err);
                return null;
            } finally {
                delete this.loadingPromises[url];
            }
        })();

        return await this.loadingPromises[url];
    }

    // --- BGM再生システム (Web Audio API ループ再生) ---
    async playBGM(type) {
        if (this.currentBgmType === type) return;
        this.init();
        this.stopBGM();

        this.currentBgmType = type;
        if (this.isMuted) return;

        const url = `bgm/${type}.mp3`;
        const buffer = await this.loadAudioBuffer(url);
        if (!buffer || this.currentBgmType !== type) return;

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(this.bgmGain);
        source.start(0);
        this.currentBgmSource = source;
    }

    setMuted(muted) {
        this.isMuted = Boolean(muted);
        if (this.bgmGain && this.ctx) {
            this.bgmGain.gain.setValueAtTime(this.isMuted ? 0 : this.bgmVolume, this.ctx.currentTime);
        }
        if (this.isMuted) {
            this.stopBGM();
        }
    }

    stopBGM() {
        if (this.currentBgmSource) {
            try {
                this.currentBgmSource.stop();
                this.currentBgmSource.disconnect();
            } catch (e) {}
            this.currentBgmSource = null;
        }
        this.currentBgmType = null;
    }

    // --- ワンショット効果音再生 (Web Audio API) ---
    async playSE(url, volume = 0.80, delaySec = 0) {
        if (this.isMuted) return;
        this.init();

        const buffer = await this.loadAudioBuffer(url);
        if (!buffer || this.isMuted) return;

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        const gainNode = this.ctx.createGain();
        const startTime = this.ctx.currentTime + delaySec;
        gainNode.gain.setValueAtTime(volume, startTime);

        source.connect(gainNode);
        gainNode.connect(this.masterGain);
        source.start(startTime);
    }

    // 敵があらわれた時の緊迫エンカウント効果音 (ドラクエ風2回連続リピート)
    async playEncounter() {
        if (this.isMuted) return;
        this.init();
        const buffer = await this.loadAudioBuffer('bgm/encounter.wav');
        if (!buffer || this.isMuted) return;

        const now = this.ctx.currentTime;
        [0, 0.42].forEach((offset) => {
            const source = this.ctx.createBufferSource();
            source.buffer = buffer;
            const gainNode = this.ctx.createGain();
            gainNode.gain.setValueAtTime(0.20, now + offset);
            source.connect(gainNode);
            gainNode.connect(this.masterGain);
            source.start(now + offset);
        });
    }

    // 正統派戦闘勝利ファンファーレ (ド-ド-ド-ファ-ソ-ラ-ド！)
    playVictory() {
        this.stopBGM();
        this.playSE('bgm/victory.wav', 0.85);
    }

    // 宿屋の心温まる宿泊ジングル (ソ-ラ-シ-ド-ソ-ド〜)
    playInn() {
        this.stopBGM();
        this.playSE('bgm/inn.wav', 0.80);
    }

    // --- 低遅延・クリアな電子効果音システム (Web Audio API) ---
    playTextChar() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.30, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.04);
    }

    playCursor() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, now);
        gain.gain.setValueAtTime(0.32, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.07);
    }

    playSelect() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1320, now + 0.04);
        gain.gain.setValueAtTime(0.40, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.13);
    }

    playCancel() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(350, now);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.11);
    }

    getNoiseBuffer() {
        this.init();
        if (this.noiseBuffer) return this.noiseBuffer;
        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * 1.0);
        const buffer = this.ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
        return buffer;
    }

    // 武器の振り抜き音（「シュッ！」タメ用）
    playSwing() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(2.6, now);
        filter.frequency.setValueAtTime(2400, now);
        filter.frequency.exponentialRampToValueAtTime(620, now + 0.11);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.36, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start(now);
        src.stop(now + 0.13);
    }

    // 会心の一撃・予告チャージ音（「キラーン！」）
    playCritCharge() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const notes = [1046, 1568, 2093, 2637];
        notes.forEach((f, idx) => {
            this.scheduleTone(f, now + idx * 0.045, 0.22, 0.34, 'triangle', 0.02);
        });
    }

    // 着弾音（通常：斬撃ノイズ＋打撃 / 会心：重低音＋高音リング＋衝撃波）
    playHit(isCritical = false) {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;

        // 打撃ボディ
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(isCritical ? 300 : 250, now);
        osc.frequency.exponentialRampToValueAtTime(isCritical ? 36 : 52, now + (isCritical ? 0.24 : 0.15));
        gain.gain.setValueAtTime(isCritical ? 0.72 : 0.56, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (isCritical ? 0.25 : 0.16));
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + (isCritical ? 0.26 : 0.17));

        // 斬撃インパクトノイズ（「ザクッ！」）
        const nSrc = this.ctx.createBufferSource();
        nSrc.buffer = this.getNoiseBuffer();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.4, now);
        filter.frequency.setValueAtTime(isCritical ? 1800 : 1400, now);
        filter.frequency.exponentialRampToValueAtTime(320, now + (isCritical ? 0.14 : 0.08));
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(isCritical ? 0.52 : 0.32, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + (isCritical ? 0.15 : 0.09));
        nSrc.connect(filter);
        filter.connect(nGain);
        nGain.connect(this.masterGain);
        nSrc.start(now);
        nSrc.stop(now + (isCritical ? 0.16 : 0.10));

        // 会心時はサブベース＋金属残響を追加
        if (isCritical) {
            const sub = this.ctx.createOscillator();
            const subGain = this.ctx.createGain();
            sub.type = 'triangle';
            sub.frequency.setValueAtTime(125, now);
            sub.frequency.exponentialRampToValueAtTime(28, now + 0.30);
            subGain.gain.setValueAtTime(0.75, now);
            subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
            sub.connect(subGain);
            subGain.connect(this.masterGain);
            sub.start(now);
            sub.stop(now + 0.32);

            this.scheduleTone(1760, now + 0.02, 0.26, 0.24, 'sine', 0.02);
        }
    }

    // 敵の攻撃予備動作音（引き・ブレス吸い込み）
    playEnemyWindup(isBreath = false) {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        if (isBreath) {
            const src = this.ctx.createBufferSource();
            src.buffer = this.getNoiseBuffer();
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.setValueAtTime(2.0, now);
            filter.frequency.setValueAtTime(220, now);
            filter.frequency.exponentialRampToValueAtTime(740, now + 0.32);
            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.02, now);
            gain.gain.linearRampToValueAtTime(0.38, now + 0.26);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
            src.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            src.start(now);
            src.stop(now + 0.38);
        } else {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(110, now);
            osc.frequency.exponentialRampToValueAtTime(195, now + 0.14);
            gain.gain.setValueAtTime(0.28, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now);
            osc.stop(now + 0.17);
        }
    }

    // 攻撃呪文・ブレス着弾音（雷鳴・爆炎）
    playSpellImpact(kind = 'fire') {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        if (kind === 'thunder') {
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2600, now);
            filter.frequency.exponentialRampToValueAtTime(160, now + 0.44);
            gain.gain.setValueAtTime(0.68, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
            this.scheduleTone(1600, now, 0.08, 0.30, 'sawtooth', 0.01);
            this.scheduleTone(95, now, 0.34, 0.55, 'triangle', 0.02);
        } else {
            filter.type = 'bandpass';
            filter.Q.setValueAtTime(1.1, now);
            filter.frequency.setValueAtTime(640, now);
            filter.frequency.exponentialRampToValueAtTime(170, now + 0.34);
            gain.gain.setValueAtTime(0.58, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
            this.scheduleTone(120, now, 0.22, 0.45, 'triangle', 0.02);
        }
        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start(now);
        src.stop(now + 0.48);
    }

    // 敵撃破・分解消滅専用SE（レトロRPG風の「ザザザッ…シュワァ…」）
    playEnemyDefeat() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const steps = 7;
        for (let i = 0; i < steps; i++) {
            const t = now + i * 0.085;
            const src = this.ctx.createBufferSource();
            src.buffer = this.getNoiseBuffer();
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.Q.setValueAtTime(2.2, t);
            filter.frequency.setValueAtTime(1150 - i * 130, t);
            const gain = this.ctx.createGain();
            const vol = Math.max(0.08, 0.42 - i * 0.045);
            gain.gain.setValueAtTime(vol, t);
            gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
            src.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterGain);
            src.start(t);
            src.stop(t + 0.09);

            this.scheduleTone(540 - i * 55, t, 0.07, vol * 0.45, 'square', 0.01);
        }
    }

    playPlayerHit() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.20);
        gain.gain.setValueAtTime(0.65, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.21);
    }

    scheduleTone(freq, startTime, duration, volume, type = 'triangle', stopPad = 0.01) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(volume, startTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(startTime);
        osc.stop(startTime + duration + stopPad);
    }

    playMagic() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        for (let i = 0; i < 5; i++) {
            this.scheduleTone(500 + i * 150, now + i * 0.04, 0.12, 0.40);
        }
    }

    playHeal() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const notes = [523, 659, 783, 1046];
        notes.forEach((f, idx) => {
            this.scheduleTone(f, now + idx * 0.06, 0.18, 0.45);
        });
    }

    playDoor() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.setValueAtTime(260, now + 0.05);
        gain.gain.setValueAtTime(0.50, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.15);
    }

    playStairs() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const notes = [220, 290, 370, 440];
        notes.forEach((f, idx) => {
            this.scheduleTone(f, now + idx * 0.065, 0.09, 0.45);
        });
    }

    playLevelUp() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const notes = [
            { f: 523, d: 0.12 }, { f: 587, d: 0.12 }, { f: 659, d: 0.12 },
            { f: 783, d: 0.25 }, { f: 659, d: 0.12 }, { f: 783, d: 0.50 }
        ];
        let offset = 0;
        notes.forEach((n) => {
            this.scheduleTone(n.f, now + offset, n.d, 0.55, 'triangle', 0.02);
            offset += n.d * 0.9;
        });
    }

    playRun() {
        if (this.isMuted) return;
        this.init();
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        gain.gain.setValueAtTime(0.40, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.11);
    }
}

const audio = new SoundEngine();
