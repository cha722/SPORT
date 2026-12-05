
'use strict';

// ==========================================
// CPF QR QUEST — TEAMS AND STATIONS
// ==========================================

const CLASSES = ['4A', '4B', '4C', '4D'];

const COLORS = [
    '#007bb6',
    '#f15b2b',
    '#009459',
    '#c49a00'
];

const TEAMS = CLASSES.flatMap(c =>
    Array.from({ length: 5 }, (_, i) =>
        c + '-' + String(i + 1).padStart(2, '0')
    )
);

const MISSIONS = [
    ['basket', 'Basketball', '5 paniers collectifs'],
    ['relais', 'Relais', '5 × 50 mètres'],
    ['precision', 'Précision', 'Lancer vers une cible'],
    ['logique', 'Énigme', 'Résoudre le défi logique'],
    ['observation', 'Observation', 'Trouver les indices'],
    ['collectif', 'Collectif', 'Défi d’équipe']
];

// ==========================================
// ORIGINAL 20 QR CODES — CORRECTED
// ==========================================

const qrBits = [
    "f9Y/KAh2ad0uo9t1dYOo4F/1B/AAVQ4pJxjIU3xKIhh1NQFW/R/bDMIlXWm6S0h1VdYgov1XTQE=",
    "f8c/SAp2Sd2uqNt1dYOa4F/1B8gA0e0TdsM6K6ffcAxOpwHi0N9sCeJsXU2zi5N3MY0gMfkX3wE=",
    "f9Y/KAl2cd0urtt1dYOs4F/1B/AAVQwpxhi8U3wVoDhONQFa/R/bDOIlXW+6S0h1XdYgov03TQE=",
    "f8A/KAp2Fd2uottFdYOU4F/1BzgAQWlOled3X7tCPu/klwEm4J+rCDLaXa6ri5906fwg//oXUQA=",
    "f94/aAl2Wd0uqdt1dYOg4F/1B/AAVQoptxg0V/yUIVgHPQFe/R/bDOIlXW+6S0h1RdYgo/0XTQE=",
    "f9U/SAt2ad2ur9s1dYOa4F/1B+gA0etTZcNWO6fdsrw+pwHq0F9tCcJsXU2yC4N3KYkg8vk35wE=",
    "f84/aAp2Vd2uq9tFdYOc4F/1BwgAQW+Ow+fXX7sdvQ+vnwEq4B+rCBLaXa6qi4904fggPPoXaQA=",
    "f9c/aAl2Wd2urNuldIO04F/1B9gA7Vya9d9RJ+DXZXk9KQCWzN/HCwpUXXK8qyl1VZUgEfEXsgA=",
    "f8o/SAp2fd2ur9tVdYOW4F/1BxgAfcgHUd9dWzuYfQ89IQAq4R+rCCpUXa+q6590TZUgfPo3aQA=",
    "f9g/aAl2Md0up9t1dYOk4F/1B8AAVQrpkBgcU3xKI9gFPQFW/Z/bDMIlXW+7S1h1VdIgYf03dQE=",
    "f8g/aAt2Yd0uoNs1dYOk4F/1B+AAVQoJ5Ri0UXxHI6gvNQFa/R/aDNIlXW+6i3h1XdQg4f1XdQE=",
    "f9w/aAp2Kd0uqdt1dYOg4F/1B/AAVQyJ0RjwRfyb45hdNQFa/R/bDNIlXW+6C3h1VdQg4P1XdQE=",
    "f80/CAl2Ed2ur9t1dYOW4F/1B8gA0e2zYcN2PSdRM6xdpwHi0N9sCdJsXU2zy6N3OY8gc/l35wE=",
    "f98/SAt2Ld0uq9vFdYO64F/1B6AAxYDU9U3R61ZPN12+lwEK6N9xDoJwXcSwSy105f4gtPjX3wE=",
    "f8U/SAl2Od2uqNt1dYOa4F/1B8gA0euzEMP+OafQsswUrwHm0N9sCdJsXU2zy6N3IY8gcvlX5wE=",
    "f8o/aAt2Pd2uqdsldYOQ4F/1BzgAQW1uIufjWbuOfr+unwEq4J+rCALaXaiqS590+fog/PpXaQA=",
    "f98/SAh2Rd0uqtuldYO24F/1B6AAxYZUtE19+9ZSto3cnwEK6N9xDqJwXcSxyx109fog9fiX3wE=",
    "f8U/SAp2Ud2uqdsVdYOW4F/1B8gA0e0zUcNSKSfNMxx2pwHm0N9sCfJsXU2yS5N3MYsgM/kX5wE=",
    "f9k/CAp2Kd2uqttVdYOa4F/1B9gA0e+z9cPqOSfP8Gx2rwHu0N9tCdJsXUuyy5N3KYsgM/lX5wE=",
    "f8M/CAh2Pd0uqdvldYO64F/1B7AAxYTUEE3F69ZQdf3clwEC6N9wDoJwXcKxSx107fog9fjX3wE="
];

const QR = Object.fromEntries(
    TEAMS.map((t, k) => {
        const b = atob(qrBits[k]);
        const path = [];

        for (let i = 0; i < 441; i++) {
            if (b.charCodeAt(i >> 3) & (1 << (i & 7))) {
                path.push(
                    `M${i % 21 + 4},${Math.floor(i / 21) + 4}h1v1h-1z`
                );
            }
        }

        return [t, [29, path.join(' ')]];
    })
);

// ==========================================
// APPLICATION STATE
// ==========================================

const $ = id => document.getElementById(id);

const blank = () => ({
    duration: 3600,
    remaining: 3600,
    endAt: null,
    phase: 'ready',
    events: []
});

let state = blank();
let initialized = false;
let jury = false;
let team = null;
let points = 50;
let stream = null;
let scanToken = 0;
let lastCode = '';
let lastScan = 0;
let detector = null;

try {
    if ('BarcodeDetector' in window) {
        detector = new BarcodeDetector({
            formats: ['qr_code']
        });
    }
} catch (e) {
    detector = null;
}

let cloud = null;
let cloudReady = false;
let connected = false;
let writing = false;
let cloudAuth = null;
let cloudRef = null;
let clockOffset = 0;

const cloudConfig = window.CPF_FIREBASE_CONFIG;

// ==========================================
// FIREBASE DATABASE
// ==========================================

function normalize(x) {
    if (!x) return blank();

    return {
        ...blank(),
        ...x,
        events: Object.values(x.events || {}).filter(e =>
            e &&
            TEAMS.includes(e.team) &&
            MISSIONS.some(m => m[0] === e.station) &&
            [25, 50, 100].includes(e.points)
        )
    };
}

function now() {
    return Date.now() + clockOffset;
}

function syncStatus(text) {
    $('syncLabel').textContent = text;

    $('publicNotice').textContent =
        text +
        ' · Résultats partagés entre les appareils. Aucun nom d’élève collecté.';
}

function canWrite() {
    return !!(
        cloudReady &&
        connected &&
        jury &&
        cloudAuth?.currentUser?.email === 'admin@cpf.edu.lb' &&
        !writing
    );
}

async function save(fn, allowInit = false) {
    if (!canWrite()) {
        feedback(
            'Base indisponible ou connexion non autorisée. Aucun point confirmé.',
            'err'
        );

        return false;
    }

    if (!initialized && !allowInit) {
        feedback(
            'Initialise la compétition dans Administration.',
            'err'
        );

        return false;
    }

    writing = true;

    try {
        const result = await cloudRef.transaction(
            raw => {
                if ((!raw && !allowInit) || (raw && allowInit)) {
                    return;
                }

                let s = normalize(raw);

                if (fn(s) === false) return;

                return s;
            },
            undefined,
            false
        );

        state = normalize(result.snapshot.val());
        initialized = result.snapshot.exists();

        render();

        return result.committed;

    } catch (e) {
        feedback(
            'Échec de l’enregistrement : ' + e.message,
            'err'
        );

        return false;

    } finally {
        writing = false;

        renderClock();
        updateSelection();
    }
}

// ==========================================
// TIMER
// ==========================================

function remaining() {
    return state.endAt
        ? Math.max(
            0,
            Math.ceil((state.endAt - now()) / 1000)
        )
        : state.remaining;
}

function phase() {
    return state.phase === 'running' && remaining() === 0
        ? 'finished'
        : state.phase;
}

function fmt(n) {
    return (
        String(Math.floor(n / 60)).padStart(2, '0') +
        ':' +
        String(n % 60).padStart(2, '0')
    );
}

function label(c) {
    return c.slice(0, 1) + 'e ' + c.slice(1);
}

function mission(id) {
    return MISSIONS.find(m => m[0] === id);
}

function validFor(t, m) {
    return state.events.some(
        e => e.team === t && e.station === m
    );
}

function eventLine(e) {
    return `
        <li>
            <span>
                <strong>
                    ${label(e.team.slice(0, 2))}
                    · Équipe ${Number(e.team.slice(3))}
                </strong>
                — ${mission(e.station)?.[1] || 'Mission'}
            </span>
            <b>+${e.points} pts</b>
        </li>
    `;
}

function renderClock() {
    const r = remaining();
    const p = phase();

    $('clock').textContent =
        initialized ? fmt(r) : '--:--';

    $('adminClock').textContent =
        initialized ? fmt(r) : '--:--';

    $('clockLabel').textContent = {
        ready: 'En attente du départ',
        running: 'Temps restant',
        paused: 'Chronomètre en pause',
        finished: 'Compétition terminée'
    }[p];

    $('status').textContent = {
        ready: '● En attente',
        running: '● En cours',
        paused: '● En pause',
        finished: '● Terminé'
    }[p];

    $('status').classList.toggle(
        'live',
        p === 'running'
    );

    $('duration').disabled = p !== 'ready';

    if (!initialized || !cloudReady) {
        $('clockLabel').textContent = cloudReady
            ? 'En attente d’initialisation'
            : 'Connexion Firebase';

        $('status').textContent = cloudReady
            ? '● À initialiser'
            : '● Connexion';
    }

    $('startRace').disabled =
        !canWrite() ||
        !initialized ||
        p === 'running' ||
        p === 'finished';

    $('pauseRace').disabled =
        !canWrite() ||
        !initialized ||
        p !== 'running';

    $('finishRace').disabled =
        !canWrite() ||
        !initialized ||
        p === 'finished';

    ['resetTimer', 'undo', 'resetAll'].forEach(id => {
        $(id).disabled = !canWrite() || !initialized;
    });

    $('initRace').disabled =
        !canWrite() || initialized;
}

// ==========================================
// PUBLIC SCOREBOARD AND TBI
// ==========================================

function render() {
    renderClock();

    const scores = CLASSES.map((c, i) => {
        const ev = state.events.filter(
            e => e.team.startsWith(c + '-')
        );

        return {
            c,
            color: COLORS[i],

            score: ev.reduce(
                (a, e) => a + e.points,
                0
            ),

            count: ev.length,

            done: TEAMS.filter(t =>
                t.startsWith(c + '-') &&
                MISSIONS.every(m =>
                    ev.some(e =>
                        e.team === t &&
                        e.station === m[0]
                    )
                )
            ).length
        };

    }).sort(
        (a, b) =>
            b.score - a.score ||
            b.count - a.count ||
            a.c.localeCompare(b.c)
    );

    $('ranks').innerHTML = scores.map(s => {
        const rank = 1 + scores.filter(v =>
            v.score > s.score ||
            (
                v.score === s.score &&
                v.count > s.count
            )
        ).length;

        return `
            <div class="card">
                <div class="rank">
                    <span class="medal">${rank}</span>

                    <div>
                        <h3>${label(s.c)}</h3>
                        <p>
                            ${s.done}/5 équipes ont terminé
                        </p>
                    </div>

                    <div class="score">
                        ${initialized
                            ? s.score.toLocaleString('fr-FR')
                            : '—'}
                        <small>pts</small>
                    </div>
                </div>

                <div class="bar">
                    <i style="
                        width:${s.count / 30 * 100}%;
                        background:${s.color}
                    "></i>
                </div>

                <div class="meta">
                    <span>${s.count}/30 missions</span>
                    <span>
                        ${Math.round(s.count / 30 * 100)} %
                    </span>
                </div>
            </div>
        `;
    }).join('');

    $('stationProgress').innerHTML =
        MISSIONS.map((m, i) => {

            const n = state.events.filter(
                e => e.station === m[0]
            ).length;

            return `
                <div class="stationbox">
                    ${i + 1}. ${m[1]}

                    <b>${initialized ? n : '—'}/20</b>

                    <div class="bar">
                        <i style="
                            width:${n * 5}%;
                            background:#007bb6
                        "></i>
                    </div>
                </div>
            `;
        }).join('');

    $('totalMissions').textContent =
        (initialized ? state.events.length : '—') +
        ' / 120';

    $('totalPoints').textContent = initialized
        ? state.events.reduce(
            (a, e) => a + e.points,
            0
        ).toLocaleString('fr-FR')
        : '—';

    $('feed').innerHTML =
        state.events
            .slice(-4)
            .reverse()
            .map(eventLine)
            .join('') ||
        '<li class="muted">Les premières validations apparaîtront ici.</li>';

    $('history').innerHTML =
        state.events
            .slice()
            .reverse()
            .map(eventLine)
            .join('') ||
        '<li class="muted">Aucune validation.</li>';

    const last = state.events.at(-1);

    $('last').textContent = last
        ? last.team +
            ' · ' +
            mission(last.station)[1] +
            ' · +' +
            last.points +
            ' pts'
        : 'Aucune validation.';

    const top = scores.filter(s =>
        s.score === scores[0].score &&
        s.count === scores[0].count
    );

    $('winner').hidden =
        phase() !== 'finished' ||
        !state.events.length;

    $('winner').textContent = top.length === 1
        ? '🏆 Victoire de la ' + label(top[0].c) + ' !'
        : '🏆 Égalité : ' +
            top.map(s => label(s.c)).join(' et ');

    updateSelection();
}

// ==========================================
// JURY FEEDBACK
// ==========================================

function feedback(msg, type = '') {
    $('feedback').textContent = msg;

    $('feedback').className =
        'feedback ' + type;
}

function updateSelection() {
    $('chosen').textContent = team
        ? label(team.slice(0, 2)) +
            ' · ' +
            Number(team.slice(3))
        : '—';

    const m = mission($('station').value);

    $('missionInfo').textContent = m
        ? m[1] +
            ' — ' +
            m[2] +
            (
                team && validFor(team, m[0])
                    ? ' · Déjà validée'
                    : ''
            )
        : '';

    $('validate').disabled =
        !canWrite() ||
        !initialized ||
        !team ||
        validFor(team, $('station').value) ||
        phase() !== 'running';
}

// ==========================================
// QR RECOGNITION
// ==========================================

function selectTeam(raw) {
    const s = String(raw || '')
        .trim()
        .toUpperCase()
        .replace(/^CPFQ:\s*/, '');

    if (!TEAMS.includes(s)) {
        team = null;

        updateSelection();

        feedback(
            'QR détecté, mais non reconnu. Utilise un dossard CPF QR Quest.',
            'err'
        );

        return;
    }

    team = s;

    updateSelection();

    if (!jury || !cloudAuth?.currentUser) {
        feedback(
            s + ' détecté — connecte-toi au portail jury.',
            'err'
        );

        return;
    }

    if (!cloudReady || !connected) {
        feedback(
            s + ' détecté — Firebase hors ligne ou accès refusé. Aucun point enregistré.',
            'err'
        );

        return;
    }

    if (!initialized) {
        feedback(
            s + ' détecté — initialise la compétition dans Administration.',
            'err'
        );

        return;
    }

    if (phase() !== 'running') {
        feedback(
            s + ' détecté — démarre le chronomètre dans Administration. Aucun point enregistré.',
            'err'
        );

        return;
    }

    if (validFor(s, $('station').value)) {
        feedback(
            s + ' : mission déjà validée.',
            'err'
        );

        return;
    }

    feedback(
        '✓ ' + s + ' reconnu.',
        'ok'
    );

    if ($('auto').checked) {
        validate();
    }
}

// ==========================================
// AUTOMATIC VALIDATION
// ==========================================

async function validate() {
    if (!jury || !team || writing) return;

    const t = team;
    const m = $('station').value;
    const p = points;

    let reason = '';

    const ok = await save(s => {
        reason = '';

        if (
            s.phase !== 'running' ||
            !s.endAt ||
            s.endAt <= now()
        ) {
            reason = 'La compétition doit être en cours.';

            return false;
        }

        if (
            s.events.some(e =>
                e.team === t &&
                e.station === m
            )
        ) {
            reason = 'Mission déjà validée.';

            return false;
        }

        s.events.push({
            team: t,
            station: m,
            points: p,
            at: now()
        });
    });

    if (ok) {
        team = null;

        updateSelection();

        feedback(
            '✓ ' + t + ' · +' + p +
            ' points enregistrés. Prêt pour le suivant.',
            'ok'
        );

        navigator.vibrate?.(70);

    } else if (reason) {
        feedback(reason, 'err');
    }
}

// ==========================================
// CAMERA SCANNER
// ==========================================

async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
        feedback(
            'Caméra indisponible. Ouvre le site HTTPS dans Safari ou Chrome, ou utilise la photo / saisie manuelle.',
            'err'
        );

        return;
    }

    if (
        typeof window.jsQR !== 'function' &&
        !detector
    ) {
        feedback(
            'Lecteur QR non chargé. Actualise la page après publication GitHub Actions.',
            'err'
        );

        return;
    }

    const token = ++scanToken;

    $('startCamera').disabled = true;

    lastCode = '';
    lastScan = 0;

    try {
        const s =
            await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: {
                        ideal: 'environment'
                    },
                    width: {
                        ideal: 1280
                    },
                    height: {
                        ideal: 720
                    }
                },
                audio: false
            });

        if (token !== scanToken || !jury) {
            s.getTracks().forEach(t => t.stop());

            return;
        }

        stream = s;

        const v = $('video');

        v.srcObject = s;

        v.setAttribute('playsinline', '');

        v.muted = true;
        v.hidden = false;

        $('target').hidden = false;
        $('cameraHint').hidden = true;

        await v.play();

        if (token !== scanToken) return;

        $('stopCamera').disabled = false;

        feedback(
            'Caméra active — présente un QR entier, à 15–30 cm environ.'
        );

        scanLoop(token);

    } catch (e) {
        if (token === scanToken) {
            stopCamera();

            feedback(
                'Caméra : ' +
                (
                    e.name === 'NotAllowedError'
                    ? 'Autorisation refusée. Autorise la caméra dans les paramètres du navigateur.'
                    : e.message
                ) +
                ' Utilise aussi la photo ou la saisie manuelle.',
                'err'
            );
        }
    }
}

function stopCamera() {
    scanToken++;

    if (stream) {
        stream.getTracks().forEach(t => t.stop());
    }

    stream = null;

    $('video').srcObject = null;
    $('video').hidden = true;

    $('target').hidden = true;
    $('cameraHint').hidden = false;

    $('startCamera').disabled = false;
    $('stopCamera').disabled = true;

    lastCode = '';
    lastScan = 0;
}

// ==========================================
// QR DECODER
// ==========================================

function decodeFrame(
    source,
    w,
    h,
    maxWidth = 1280
) {
    if (
        typeof window.jsQR !== 'function' ||
        !w ||
        !h
    ) {
        return '';
    }

    const c = $('canvas');

    const scale = Math.min(
        1,
        maxWidth / Math.max(w, h)
    );

    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);

    const ctx = c.getContext('2d', {
        willReadFrequently: true
    });

    ctx.drawImage(
        source,
        0,
        0,
        c.width,
        c.height
    );

    const d = ctx.getImageData(
        0,
        0,
        c.width,
        c.height
    );

    return window.jsQR(
        d.data,
        d.width,
        d.height,
        {
            inversionAttempts: 'attemptBoth'
        }
    )?.data || '';
}

// ==========================================
// CONTINUOUS AUTOMATIC SCANNING
// ==========================================

async function scanLoop(token) {
    if (token !== scanToken || !stream) return;

    let raw = '';

    try {
        const v = $('video');

        if (
            v.readyState >= 2 &&
            v.videoWidth
        ) {
            if (detector) {
                try {
                    const r =
                        await detector.detect(v);

                    raw = r[0]?.rawValue || '';

                } catch (e) {
                    detector = null;
                }
            }

            if (!raw) {
                raw = decodeFrame(
                    v,
                    v.videoWidth,
                    v.videoHeight
                );
            }
        }

    } catch (e) {
        if (token === scanToken) {
            feedback(
                'Erreur de lecture QR : ' + e.message,
                'err'
            );
        }
    }

    if (token !== scanToken || !stream) return;

    if (raw) {
        const signature =
            raw +
            '|' + $('station').value +
            '|' + phase() +
            '|' + initialized +
            '|' + connected +
            '|' + cloudReady;

        if (!writing && signature !== lastCode) {
            lastCode = signature;

            selectTeam(raw);
        }

        lastScan = Date.now();

    } else if (Date.now() - lastScan > 850) {
        lastCode = '';
    }

    setTimeout(
        () => scanLoop(token),
        160
    );
}

// ==========================================
// SCAN QR FROM PHOTO
// ==========================================

const photoLabel =
    document.createElement('label');

photoLabel.className = 'formlabel';

photoLabel.textContent =
    'Autre méthode : scanner une photo du QR';

const photoInput =
    document.createElement('input');

photoInput.type = 'file';
photoInput.accept = 'image/*';
photoInput.style.display = 'block';

photoLabel.appendChild(photoInput);

$('feedback').before(photoLabel);

photoInput.onchange = async () => {
    const file = photoInput.files?.[0];

    if (!file) return;

    stopCamera();

    const u = URL.createObjectURL(file);

    try {
        const img = new Image();

        img.src = u;

        await img.decode();

        if (!jury) return;

        let raw = '';

        if (detector) {
            try {
                raw =
                    (await detector.detect(img))[0]?.rawValue ||
                    '';

            } catch (e) {}
        }

        if (!raw) {
            raw = decodeFrame(
                img,
                img.naturalWidth,
                img.naturalHeight,
                1800
            );
        }

        if (raw) {
            selectTeam(raw);

        } else {
            feedback(
                'Aucun QR trouvé dans cette photo. Prends une photo nette et bien éclairée.',
                'err'
            );
        }

    } catch (e) {
        feedback(
            'Photo illisible : ' + e.message,
            'err'
        );

    } finally {
        URL.revokeObjectURL(u);

        photoInput.value = '';
    }
};

// ==========================================
// PUBLIC AND JURY INTERFACES
// ==========================================

function showPublic() {
    stopCamera();

    $('jury').hidden = true;
    $('public').hidden = false;

    render();
}

function showJury(name = 'Scan') {
    exitTbi();

    $('public').hidden = true;
    $('jury').hidden = false;

    tab(name);

    render();
}

function tab(name) {
    if (name !== 'Scan') {
        stopCamera();
    }

    ['Scan', 'Cards', 'Admin'].forEach(n => {
        $('jury' + n).hidden = n !== name;
    });

    document.querySelectorAll('[data-tab]')
        .forEach(b => {
            b.classList.toggle(
                'active',
                b.dataset.tab === name
            );
        });
}

function tbi() {
    showPublic();

    document.body.classList.add('tbi');

    if (!document.fullscreenElement) {
        document.documentElement
            .requestFullscreen?.()
            .catch(() => {});
    }
}

function exitTbi() {
    document.body.classList.remove('tbi');

    if (document.fullscreenElement) {
        document.exitFullscreen?.()
            .catch(() => {});
    }
}

// ==========================================
// STATION SELECTION
// ==========================================

$('station').innerHTML = MISSIONS.map(m =>
    `<option value="${m[0]}">${m[1]}</option>`
).join('');

$('station').onchange = () => {
    team = null;
    lastCode = '';

    updateSelection();

    feedback(
        'Station modifiée. Prêt à scanner.'
    );
};

// ==========================================
// PRINTABLE QR CARDS
// ==========================================

$('qrCards').innerHTML = TEAMS.map(t => {
    const [n, d] = QR[t];

    return `
        <div class="qr">
            <strong>
                ${label(t.slice(0, 2))}
                · Éq. ${Number(t.slice(3))}
            </strong>

            <svg
                viewBox="0 0 ${n} ${n}"
                xmlns="http://www.w3.org/2000/svg"
                shape-rendering="crispEdges"
                aria-label="QR ${t}"
            >
                <rect
                    width="${n}"
                    height="${n}"
                    fill="white"
                />

                <path d="${d}" fill="black"/>
            </svg>

            <strong style="font-size:13px">
                ${t}
            </strong>

            <p>Présenter ce QR au jury</p>
        </div>
    `;
}).join('');

// ==========================================
// FIREBASE AUTHENTICATION
// ==========================================

const requestedView =
    new URLSearchParams(location.search)
        .get('view');

let loginTab = requestedView === 'admin'
    ? 'Admin'
    : 'Scan';

function openLogin(name = 'Scan') {
    loginTab = name;

    if (jury) {
        showJury(name);

        return;
    }

    exitTbi();

    $('login').hidden = false;

    $('username').value = 'admin@cpf.edu.lb';

    $('password').value = '';

    $('loginError').hidden = true;

    $('password').focus();
}

$('juryBtn').onclick = () => {
    openLogin('Scan');
};

$('closeLogin').onclick = () => {
    $('login').hidden = true;
};

$('loginForm').onsubmit = async e => {
    e.preventDefault();

    $('loginError').hidden = true;

    try {
        if (!cloudAuth) {
            throw Error(
                'Firebase pas encore chargé. Vérifie la connexion.'
            );
        }

        await cloudAuth.signInWithEmailAndPassword(
            'admin@cpf.edu.lb',
            $('password').value
        );

        $('password').value = '';

        jury = true;

        $('auto').checked = true;

        $('login').hidden = true;

        showJury(loginTab);

    } catch (err) {
        $('loginError').textContent = err.message;
        $('loginError').hidden = false;
    }
};

$('logout').onclick = () => {
    jury = false;
    team = null;

    $('auto').checked = true;

    cloudAuth?.signOut();

    showPublic();
};

// ==========================================
// INTERFACE BUTTONS
// ==========================================

$('publicBtn').onclick = showPublic;

$('tbiBtn').onclick = tbi;

$('exitTbi').onclick = exitTbi;

document.querySelectorAll('[data-tab]')
    .forEach(b => {
        b.onclick = () => tab(b.dataset.tab);
    });

$('startCamera').onclick = startCamera;

$('stopCamera').onclick = stopCamera;

$('manualBtn').onclick = () => {
    selectTeam($('manual').value);

    $('manual').value = '';
};

$('manual').onkeydown = e => {
    if (e.key === 'Enter') {
        $('manualBtn').click();
    }
};

$('clearTeam').onclick = () => {
    team = null;
    lastCode = '';

    updateSelection();

    feedback('Prêt à scanner.');
};

document.querySelectorAll('[data-points]')
    .forEach(b => {
        b.onclick = () => {
            points = Number(b.dataset.points);

            document
                .querySelectorAll('[data-points]')
                .forEach(x => {
                    x.classList.toggle(
                        'active',
                        x === b
                    );
                });
        };
    });

$('validate').onclick = validate;

$('print').onclick = () => {
    window.print();
};

// ==========================================
// ADMINISTRATION — START
// ==========================================

$('startRace').onclick = () => save(s => {
    if (s.phase === 'ready') {
        const n = Math.max(
            1,
            Math.min(
                180,
                Number($('duration').value) || 60
            )
        );

        s.duration = n * 60;
        s.remaining = n * 60;
    }

    if (
        s.phase === 'ready' ||
        s.phase === 'paused'
    ) {
        s.endAt =
            now() + s.remaining * 1000;

        s.phase = 'running';
    }
});

// ==========================================
// ADMINISTRATION — PAUSE
// ==========================================

$('pauseRace').onclick = () => save(s => {
    if (s.phase === 'running') {
        s.remaining = s.endAt
            ? Math.max(
                0,
                Math.ceil(
                    (s.endAt - now()) / 1000
                )
            )
            : s.remaining;

        s.endAt = null;

        s.phase = s.remaining
            ? 'paused'
            : 'finished';
    }
});

// ==========================================
// ADMINISTRATION — FINISH
// ==========================================

$('finishRace').onclick = () => save(s => {
    s.remaining = 0;
    s.endAt = null;
    s.phase = 'finished';
});

// ==========================================
// ADMINISTRATION — RESET TIMER
// ==========================================

$('resetTimer').onclick = () => {
    if (
        confirm(
            'Remettre le chrono à zéro sans effacer les scores ?'
        )
    ) {
        save(s => {
            s.remaining = s.duration;
            s.endAt = null;
            s.phase = 'ready';

            $('duration').value =
                s.duration / 60;
        });
    }
};

// ==========================================
// ADMINISTRATION — UNDO
// ==========================================

$('undo').onclick = () => {
    if (
        state.events.length &&
        confirm(
            'Annuler la dernière validation ?'
        )
    ) {
        save(s => s.events.pop());
    }
};

// ==========================================
// ADMINISTRATION — RESET ALL
// ==========================================

$('resetAll').onclick = () => {
    if (
        confirm(
            'Effacer tous les scores et réinitialiser la compétition ?'
        )
    ) {
        save(s => {
            Object.assign(s, blank());

            $('duration').value = 60;
        });
    }
};

// ==========================================
// INITIALIZE COMPETITION
// ==========================================

$('initRace').onclick = async () => {
    const ok = await save(raw => {
        Object.assign(raw, blank());
    }, true);

    if (ok) {
        alert('Compétition initialisée.');
    }
};

// ==========================================
// EXPORT RESULTS
// ==========================================

$('exportCsv').onclick = () => {
    const csv =
        'Equipe;Station;Points;Date\n' +
        state.events.map(e => [
            e.team,
            e.station,
            e.points,
            new Date(e.at).toISOString()
        ].join(';')).join('\n');

    const url = URL.createObjectURL(
        new Blob(
            ['\uFEFF' + csv],
            {
                type: 'text/csv;charset=utf-8'
            }
        )
    );

    const a = document.createElement('a');

    a.href = url;

    a.download =
        'CPF-QR-QUEST-resultats.csv';

    a.click();

    setTimeout(
        () => URL.revokeObjectURL(url),
        1000
    );
};

// ==========================================
// SHARE WEBSITE AND TBI
// ==========================================

function sharedURL(view) {
    const u = new URL(location.href);

    u.search = '';

    if (view) {
        u.searchParams.set('view', view);
    }

    return u.href;
}

$('openDisplay').onclick = () => {
    window.open(
        sharedURL('tbi'),
        '_blank',
        'noopener'
    );
};

$('copyShared').onclick = async () => {
    const link = sharedURL();

    try {
        await navigator.clipboard.writeText(link);

        alert('Lien copié.');

    } catch (e) {
        prompt('Copie ce lien :', link);
    }
};

// ==========================================
// CONFIGURATION — BUTTON HIDDEN BY CSS
// ==========================================

$('cloudBtn').onclick = () => {
    $('cloudModal').hidden = false;
};

$('cloudClose').onclick = () => {
    $('cloudModal').hidden = true;
};

$('copyRules').onclick = async () => {
    try {
        await navigator.clipboard.writeText(
            $('rulesText').value
        );

        alert('Règles copiées.');

    } catch (e) {
        $('rulesText').focus();
        $('rulesText').select();

        alert('Copie le texte sélectionné.');
    }
};

// ==========================================
// REAL-TIME FIREBASE CONNECTION
// ==========================================

async function connectCloud() {
    try {
        syncStatus('Connexion Firebase…');

        if (!cloudConfig?.apiKey) {
            throw Error(
                'Configuration absente : configure FIREBASE_API_KEY dans GitHub Actions et publie via le workflow.'
            );
        }

        if (!window.firebase) {
            throw Error(
                'SDK Firebase absent : publie via GitHub Actions.'
            );
        }

        cloud = window.firebase.initializeApp(
            cloudConfig
        );

        cloudAuth = cloud.auth();

        const db = cloud.database();

        cloudRef = db.ref(
            'cpfQuestOfficial/state'
        );

        cloudAuth.onAuthStateChanged(user => {
            jury =
                user?.email === 'admin@cpf.edu.lb';

            if (!jury && !$('jury').hidden) {
                showPublic();
            }

            if (jury && !$('login').hidden) {
                $('login').hidden = true;

                showJury(loginTab);
            }

            render();
        });

        db.ref('.info/serverTimeOffset')
            .on('value', s => {
                clockOffset = s.val() || 0;
            });

        db.ref('.info/connected')
            .on('value', s => {
                connected = s.val() === true;

                syncStatus(
                    connected && cloudReady
                        ? (
                            initialized
                                ? '● En direct'
                                : 'Connecté — initialise la compétition'
                        )
                        : connected
                            ? 'Chargement des scores…'
                            : 'Hors ligne — aucune validation confirmée'
                );

                render();
            });

        cloudRef.on(
            'value',
            s => {
                state = normalize(s.val());

                initialized = s.exists();

                cloudReady = true;

                syncStatus(
                    connected
                        ? (
                            initialized
                                ? '● En direct'
                                : 'Connecté — initialise la compétition'
                        )
                        : 'Hors ligne'
                );

                render();
            },

            err => {
                cloudReady = false;

                syncStatus(
                    'Accès refusé : publie les règles dans Firebase'
                );

                console.error(err);

                render();
            }
        );

    } catch (err) {
        syncStatus(
            'Connexion Firebase impossible : ' +
            err.message
        );

        console.error(err);

        render();
    }
}

// ==========================================
// CONNECTION DIAGNOSTIC — 15 SECONDS
// ==========================================

setTimeout(() => {
    if (!connected || !cloudReady) {
        const current =
            $('syncLabel').textContent;

        if (
            !/Accès refusé|Connexion Firebase impossible/
                .test(current)
        ) {
            syncStatus(
                'Firebase : connexion non établie. Vérifie Internet, la publication GitHub Actions et les règles Firebase.'
            );
        }
    }
}, 15000);

// ==========================================
// START APPLICATION
// ==========================================

window.addEventListener(
    'pagehide',
    stopCamera
);

let expiredShown = false;

setInterval(() => {
    renderClock();

    const expired =
        state.phase === 'running' &&
        remaining() === 0;

    if (expired && !expiredShown) {
        render();
    }

    expiredShown = expired;

}, 250);

$('auto').checked = true;

connectCloud();

if (requestedView === 'tbi') {
    document.body.classList.add('tbi');
}

render();

if (
    requestedView === 'admin' ||
    requestedView === 'jury'
) {
    openLogin(
        requestedView === 'admin'
            ? 'Admin'
            : 'Scan'
    );
}

if (requestedView === 'setup') {
    $('cloudModal').hidden = false;
}
