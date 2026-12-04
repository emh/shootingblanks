export function revealOrder(phrase, day) {
    let seed = Number(day.replaceAll('-', ''));
    function random() {
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 2 ** 32;
    }
    const words = [];
    let word = [];
    for (let i = 0; i < phrase.length; i++) {
        if (phrase[i] === ' ') {
            words.push(word);
            word = [];
        } else if (/[a-z]/i.test(phrase[i])) word.push(i);
    }
    words.push(word);
    const order = [];
    let previous;
    while (words.some(word => word.length)) {
        // Longer words get more chances, but the previous word gets only 5% of its usual weight.
        const weights = words.map(word => Math.sqrt(word.length) * (word === previous ? 0.05 : 1));
        let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
        const chosen = words.find((word, i) => {
            draw -= weights[i];
            return draw < 0;
        });
        const position = Math.floor(random() * chosen.length);
        order.push(chosen.splice(position, 1)[0]);
        previous = chosen;
    }
    return order;
}

export function board(game) {
    if (!game) return null;
    const order = revealOrder(game.phrase, game.day);
    const shown = new Set(order.slice(0, game.revealed));
    const mask = Array.from(game.phrase, (c, i) => /[a-z]/i.test(c) && !shown.has(i) ? '_' : c).join('');
    return {
        day: game.day, status: game.status, version: game.version, mask,
        revealed: game.revealed, total: order.length, score: game.score,
        answer: game.status === 'playing' ? null : game.phrase,
        ...(game.heard_before ? {heardBefore: game.heard_before} : {}),
        ...(game.finished_at ? {elapsedSeconds: game.elapsed_seconds, puzzleId: game.puzzle_id} : {})
    };
}

// Evaluate one move before the caller persists it or displays the new board.
export function playTurn(game, action, {version, guess}) {
    if (version !== game.version || game.status !== 'playing') return {game, stale: true};
    const current = board(game);
    const next = {...game, version: game.version + 1};
    if (action === 'reveal') {
        next.revealed++;
        if (next.revealed === current.total) {
            next.status = 'revealed';
            next.score = 0;
        }
        return {game: next};
    }
    if (action !== 'attempt') throw new Error('Unknown game action');
    if (typeof guess !== 'string') return {error: 'Enter a phrase.'};
    guess = guess.trim().toLowerCase();
    if (guess.length !== current.mask.length || !Array.from(current.mask).every((c, i) =>
        c === '_' ? /^[a-z]$/.test(guess[i]) : c === guess[i])) return {error: 'Fill every blank.'};
    const correct = guess === game.phrase;
    if (correct) {
        next.status = 'solved';
        next.score = Math.round(100 * (1 - game.revealed / current.total));
    }
    return {game: next, guess, correct};
}
