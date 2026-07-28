/**
 * ChronoPulse Atmosphere Master Engine
 */
class TimeEngine {
    constructor() {
        this.displayTime = document.getElementById('display-time');
        this.progressBar = document.getElementById('progress-bar');
        this.btnStart = document.getElementById('btn-start');
        this.btnReset = document.getElementById('btn-reset');
        this.btnLap = document.getElementById('btn-lap');
        this.btnExport = document.getElementById('btn-export');
        this.startIcon = document.getElementById('start-icon');
        this.lapsList = document.getElementById('laps-list');
        this.timerInputs = document.getElementById('timer-inputs');
        this.appContainer = document.querySelector('.app-container');
        this.weatherQuote = document.getElementById('weather-quote');
        this.volumeSlider = document.getElementById('volume-slider');

        // Ponteiros
        this.handHour = document.getElementById('hand-hour');
        this.handMinute = document.getElementById('hand-minute');
        this.handSecond = document.getElementById('hand-second');
        
        // Estado
        this.mode = 'stopwatch';
        this.currentTheme = 'sunny';
        this.isRunning = false;
        this.startTime = 0;
        this.elapsedTime = 0;
        this.timerDuration = 0;
        this.animationFrameId = null;
        this.laps = [];
        this.ambientVolume = 0.3;

        // Pomodoro State
        this.pomodoroStage = 'work'; // 'work' ou 'break'

        // Geometria
        this.radius = 130;
        this.circumference = 2 * Math.PI * this.radius;

        // Audio
        this.audioCtx = null;
        this.ambientNoiseNode = null;
        this.birdInterval = null;
        this.cricketInterval = null;

        this.init();
    }

    init() {
        this.registerServiceWorker();
        this.requestNotificationPermission();
        this.loadStorage();
        this.setupEventListeners();
        this.setupKeyboardShortcuts();
        this.setupWeatherThemes();
        this.generateRaindrops();
        this.generateStars();
        this.updateDisplay(0);
    }

    registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('./sw.js').catch(err => console.log('SW error:', err));
        }
    }

    requestNotificationPermission() {
        if ('Notification' in window && Notification.permission !== 'granted') {
            Notification.requestPermission();
        }
    }

    sendNotification(title, body) {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(title, { body, icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="%2338bdf8"/></svg>' });
        }
    }

    loadStorage() {
        const savedTheme = localStorage.getItem('cp_theme');
        const savedVol = localStorage.getItem('cp_volume');
        const savedLaps = localStorage.getItem('cp_laps');

        if (savedVol !== null) {
            this.ambientVolume = parseFloat(savedVol);
            this.volumeSlider.value = savedVol;
        }

        if (savedLaps) {
            this.laps = JSON.parse(savedLaps);
            this.renderLaps();
            if (this.laps.length > 0) this.btnExport.classList.remove('hidden');
        }

        if (savedTheme) {
            this.setTheme(savedTheme);
        } else {
            const hour = new Date().getHours();
            this.setTheme(hour >= 6 && hour < 18 ? 'sunny' : 'night');
        }
    }

    saveStorage() {
        localStorage.setItem('cp_theme', this.currentTheme);
        localStorage.setItem('cp_volume', this.ambientVolume);
        localStorage.setItem('cp_laps', JSON.stringify(this.laps));
    }

    initAudioContext() {
        if (!this.audioCtx) {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (AudioContextClass) this.audioCtx = new AudioContextClass();
        }
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
            this.audioCtx.resume();
        }
    }

    setupEventListeners() {
        this.btnStart.addEventListener('click', () => {
            this.initAudioContext();
            this.toggleStart();
        });

        this.btnReset.addEventListener('click', () => this.reset());
        this.btnLap.addEventListener('click', () => this.recordLap());
        this.btnExport.addEventListener('click', () => this.exportLapsToCSV());

        this.volumeSlider.addEventListener('input', (e) => {
            this.ambientVolume = parseFloat(e.target.value);
            this.saveStorage();
            if (this.isRunning) this.playAmbientSound();
        });

        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.switchMode(e.target.dataset.mode));
        });
    }

    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

            switch (e.code) {
                case 'Space':
                    e.preventDefault();
                    this.initAudioContext();
                    this.toggleStart();
                    break;
                case 'KeyR':
                    this.reset();
                    break;
                case 'KeyL':
                    if (this.mode === 'stopwatch') this.recordLap();
                    break;
            }
        });
    }

    setupWeatherThemes() {
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.initAudioContext();
                const theme = e.target.closest('.theme-btn').dataset.theme;
                this.setTheme(theme);
            });
        });
    }

    setTheme(theme) {
        const quotes = {
            sunny: "Foco no dia ensolarado ☀️",
            storm: "Foco total sob a tempestade ⛈️",
            night: "Produtividade na calmaria da noite 🌙"
        };

        this.currentTheme = theme;
        document.body.setAttribute('data-theme', theme);
        
        document.querySelectorAll('.theme-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.theme === theme);
        });

        this.weatherQuote.textContent = quotes[theme];
        this.saveStorage();

        if (this.isRunning) {
            this.playAmbientSound();
        }
    }

    generateRaindrops() {
        const container = document.getElementById('rain-container');
        container.innerHTML = '';
        for (let i = 0; i < 60; i++) {
            const drop = document.createElement('div');
            drop.className = 'drop';
            drop.style.left = `${Math.random() * 100}%`;
            drop.style.animationDuration = `${0.5 + Math.random() * 0.5}s`;
            drop.style.animationDelay = `${Math.random() * 2}s`;
            container.appendChild(drop);
        }
    }

    generateStars() {
        const container = document.getElementById('stars-container');
        container.innerHTML = '';
        for (let i = 0; i < 50; i++) {
            const star = document.createElement('div');
            star.className = 'star';
            star.style.width = `${1 + Math.random() * 2}px`;
            star.style.height = star.style.width;
            star.style.top = `${Math.random() * 100}%`;
            star.style.left = `${Math.random() * 100}%`;
            star.style.animationDuration = `${2 + Math.random() * 3}s`;
            container.appendChild(star);
        }
    }

    toggleStart() {
        if (this.isRunning) {
            this.pause();
        } else {
            this.start();
        }
    }

    start() {
        if ((this.mode === 'timer' || this.mode === 'pomodoro') && this.elapsedTime === 0) {
            if (this.mode === 'pomodoro') {
                this.timerDuration = (this.pomodoroStage === 'work' ? 25 : 5) * 60 * 1000;
            } else {
                const h = parseInt(document.getElementById('input-hours').value) || 0;
                const m = parseInt(document.getElementById('input-minutes').value) || 0;
                const s = parseInt(document.getElementById('input-seconds').value) || 0;
                this.timerDuration = (h * 3600 + m * 60 + s) * 1000;
            }
            
            if (this.timerDuration <= 0) return;
            this.elapsedTime = this.timerDuration;
            this.timerInputs.classList.add('hidden');
        }

        this.isRunning = true;
        this.startIcon.textContent = '❚❚';
        this.appContainer.classList.add('pulsing');
        
        this.startTime = performance.now() - (this.mode === 'stopwatch' ? this.elapsedTime : (this.timerDuration - this.elapsedTime));
        
        this.playAmbientSound();
        this.tick();
    }

    pause() {
        this.isRunning = false;
        this.startIcon.textContent = '▶';
        this.appContainer.classList.remove('pulsing');
        cancelAnimationFrame(this.animationFrameId);
        this.stopAmbientSound();
    }

    reset() {
        this.pause();
        this.elapsedTime = 0;
        this.updateDisplay(0);
        this.setProgress(1);

        document.title = "ChronoPulse Pro";

        if (this.mode === 'timer') {
            this.timerInputs.classList.remove('hidden');
        }
    }

    tick() {
        if (!this.isRunning) return;

        const now = performance.now();

        if (this.mode === 'stopwatch') {
            this.elapsedTime = now - this.startTime;
            this.updateDisplay(this.elapsedTime);
            this.setProgress((this.elapsedTime % 60000) / 60000);
        } else {
            const timePassed = now - this.startTime;
            this.elapsedTime = this.timerDuration - timePassed;

            if (this.elapsedTime <= 0) {
                this.elapsedTime = 0;
                this.updateDisplay(0);
                this.setProgress(0);
                this.pause();
                this.triggerAlarm();
                this.triggerConfetti();

                if (this.mode === 'pomodoro') {
                    const msg = this.pomodoroStage === 'work' ? "Hora da pausa! (5 min)" : "Volta ao foco! (25 min)";
                    this.sendNotification("Pomodoro Concluído!", msg);
                    this.pomodoroStage = this.pomodoroStage === 'work' ? 'break' : 'work';
                } else {
                    this.sendNotification("Temporizador Finalizado!", "O tempo limite foi atingido.");
                }
                return;
            }

            this.updateDisplay(this.elapsedTime);
            this.setProgress(this.elapsedTime / this.timerDuration);
        }

        this.animationFrameId = requestAnimationFrame(() => this.tick());
    }

    updateDisplay(ms) {
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const milliseconds = Math.floor((ms % 1000) / 10);

        const pad = (num) => String(num).padStart(2, '0');

        this.displayTime.innerHTML = `
            ${pad(hours)}:${pad(minutes)}:${pad(seconds)}<small>.${pad(milliseconds)}</small>
        `;

        if (this.isRunning) {
            document.title = `(${pad(minutes)}:${pad(seconds)}) ChronoPulse`;
        }

        const secDegree = (this.mode === 'stopwatch') 
            ? (ms / 1000) * 6 
            : -(ms / 1000) * 6;

        const minDegree = (minutes * 6) + (seconds * 0.1);
        const hourDegree = (hours * 30) + (minutes * 0.5);

        this.handSecond.style.transform = `rotate(${secDegree}deg)`;
        this.handMinute.style.transform = `rotate(${minDegree}deg)`;
        this.handHour.style.transform = `rotate(${hourDegree}deg)`;
    }

    setProgress(percent) {
        const offset = this.circumference - (percent * this.circumference);
        this.progressBar.style.strokeDashoffset = offset;
    }

    recordLap() {
        if (this.mode !== 'stopwatch' || !this.isRunning) return;
        this.laps.push(this.elapsedTime);
        this.renderLaps();
        this.saveStorage();
        this.btnExport.classList.remove('hidden');

        if (navigator.vibrate) navigator.vibrate(50);
    }

    renderLaps() {
        this.lapsList.innerHTML = '';
        const minTime = Math.min(...this.laps);
        const maxTime = Math.max(...this.laps);

        [...this.laps].reverse().forEach((lap, index) => {
            const actualIndex = this.laps.length - index;
            const li = document.createElement('li');
            
            let statusClass = '';
            if (this.laps.length > 2) {
                if (lap === minTime) statusClass = 'fastest';
                if (lap === maxTime) statusClass = 'slowest';
            }

            li.className = `lap-item ${statusClass}`;
            li.innerHTML = `
                <span>Volta ${actualIndex}</span>
                <span>${this.formatSimpleTime(lap)}</span>
            `;
            this.lapsList.appendChild(li);
        });
    }

    formatSimpleTime(ms) {
        const totalSec = Math.floor(ms / 1000);
        const m = Math.floor(totalSec / 60);
        const s = totalSec % 60;
        const msTwoDigits = Math.floor((ms % 1000) / 10);
        const pad = (n) => String(n).padStart(2, '0');
        return `${pad(m)}:${pad(s)}.${pad(msTwoDigits)}`;
    }

    exportLapsToCSV() {
        if (this.laps.length === 0) return;

        let csvContent = "data:text/csv;charset=utf-8,Volta,Tempo\n";
        this.laps.forEach((lap, index) => {
            csvContent += `${index + 1},${this.formatSimpleTime(lap)}\n`;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "chronopulse_voltas.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    switchMode(newMode) {
        if (this.mode === newMode) return;
        this.mode = newMode;
        this.reset();

        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === newMode);
        });

        if (this.mode === 'timer') {
            this.timerInputs.classList.remove('hidden');
            this.btnLap.style.display = 'none';
        } else if (this.mode === 'pomodoro') {
            this.timerInputs.classList.add('hidden');
            this.btnLap.style.display = 'none';
            this.pomodoroStage = 'work';
        } else {
            this.timerInputs.classList.add('hidden');
            this.btnLap.style.display = 'flex';
        }
    }

    playAmbientSound() {
        this.stopAmbientSound();
        if (!this.audioCtx || this.ambientVolume === 0) return;

        if (this.currentTheme === 'storm') {
            const bufferSize = this.audioCtx.sampleRate * 2;
            const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
            const data = buffer.getChannelData(0);

            let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (let i = 0; i < bufferSize; i++) {
                let white = Math.random() * 2 - 1;
                b0 = 0.99886 * b0 + white * 0.0555179;
                b1 = 0.99332 * b1 + white * 0.0750759;
                b2 = 0.96900 * b2 + white * 0.1538520;
                b3 = 0.86650 * b3 + white * 0.3104856;
                b4 = 0.55000 * b4 + white * 0.5329522;
                b5 = -0.7616 * b5 - white * 0.0168980;
                data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
                data[i] *= (0.015 * this.ambientVolume);
                b6 = white * 0.115926;
            }

            this.ambientNoiseNode = this.audioCtx.createBufferSource();
            this.ambientNoiseNode.buffer = buffer;
            this.ambientNoiseNode.loop = true;
            this.ambientNoiseNode.connect(this.audioCtx.destination);
            this.ambientNoiseNode.start();

        } else if (this.currentTheme === 'sunny') {
            this.birdInterval = setInterval(() => {
                if (!this.isRunning) return;
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();

                osc.type = 'sine';
                osc.frequency.setValueAtTime(2000 + Math.random() * 1000, this.audioCtx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(3000 + Math.random() * 500, this.audioCtx.currentTime + 0.1);

                gain.gain.setValueAtTime(0.02 * this.ambientVolume, this.audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.15);

                osc.connect(gain);
                gain.connect(this.audioCtx.destination);

                osc.start();
                osc.stop(this.audioCtx.currentTime + 0.15);
            }, 2500);

        } else if (this.currentTheme === 'night') {
            this.cricketInterval = setInterval(() => {
                if (!this.isRunning) return;
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(4500, this.audioCtx.currentTime);

                gain.gain.setValueAtTime(0.01 * this.ambientVolume, this.audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.05);

                osc.connect(gain);
                gain.connect(this.audioCtx.destination);

                osc.start();
                osc.stop(this.audioCtx.currentTime + 0.05);
            }, 800);
        }
    }

    stopAmbientSound() {
        if (this.ambientNoiseNode) {
            this.ambientNoiseNode.stop();
            this.ambientNoiseNode = null;
        }
        if (this.birdInterval) clearInterval(this.birdInterval);
        if (this.cricketInterval) clearInterval(this.cricketInterval);
    }

    triggerAlarm() {
        if (!this.audioCtx) return;
        if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);

        const oscillator = this.audioCtx.createOscillator();
        const gainNode = this.audioCtx.createGain();

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, this.audioCtx.currentTime);
        gainNode.gain.setValueAtTime(0.2, this.audioCtx.currentTime);

        oscillator.connect(gainNode);
        gainNode.connect(this.audioCtx.destination);

        oscillator.start();
        oscillator.stop(this.audioCtx.currentTime + 1.2);
    }

    triggerConfetti() {
        const canvas = document.getElementById('confetti-canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const particles = [];
        const colors = ['#fbbf24', '#f97316', '#38bdf8', '#a855f7', '#10b981'];

        for (let i = 0; i < 80; i++) {
            particles.push({
                x: canvas.width / 2,
                y: canvas.height / 2,
                vx: (Math.random() - 0.5) * 12,
                vy: (Math.random() - 0.5) * 12 - 3,
                color: colors[Math.floor(Math.random() * colors.length)],
                size: Math.random() * 6 + 4,
                life: 100
            });
        }

        function animate() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            let active = false;

            particles.forEach(p => {
                if (p.life > 0) {
                    active = true;
                    p.x += p.vx;
                    p.y += p.vy;
                    p.vy += 0.15;
                    p.life--;

                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                    ctx.fill();
                }
            });

            if (active) requestAnimationFrame(animate);
        }
        animate();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.chronoPulse = new TimeEngine();
});