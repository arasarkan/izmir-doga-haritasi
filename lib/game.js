'use strict';
// Quiz, haneler, profiller ve lider tablosu.
//
//   POST   /api/players               profil oluştur (takma ad + hane) → kurtarma kodu
//   POST   /api/login                 kurtarma koduyla giriş
//   GET    /api/me, DELETE /api/me    kendi profilim (X-Player-Key başlığıyla)
//   GET    /api/players/:id           herkese açık profil
//   DELETE /api/players/:id           (takım) profili sil
//   GET    /api/leaderboard           lider tablosu ve Hane Kupası
//   GET    /api/quizzes               quiz listesi
//   POST   /api/quizzes/:id/start     quiz başlat (doğru cevaplar gönderilmez)
//   POST   /api/attempts/:id/answer   soruyu cevapla; yalnızca ilk cevap sayılır
//
// Hesaplarda e-posta, şifre ya da IP tutulmaz. Kurtarma kodunun kendisi değil,
// gizli anahtarla alınmış özeti saklanır.
const crypto = require('crypto');
const QUIZZES = require('./quizzes');

const HOUSES = ['flamingo', 'caretta', 'fok', 'zeytin'];
const POINTS = 10;
const ATTEMPT_TTL = 30 * 60e3;
const RESERVED = ['admin', 'yonetici', 'yönetici', 'moderat', 'takım', 'takim', '9021', 'frc', 'izmir doğa', 'resmi'];
const NICK_RE = /^[\p{L}\p{N}][\p{L}\p{N} _.-]{1,18}[\p{L}\p{N}]$/u;
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // I, L, O, U yok: birbirine karışmasın

const randB32 = n => [...crypto.randomBytes(n)].map(b => B32[b & 31]).join('');
const newKey = () => randB32(20).match(/.{4}/g).join('-');
// Elle yazılan kodu toparla: küçük harf, boşluk, O yerine 0, I/L yerine 1.
const normKey = k => String(k || '').toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const maxOf = q => q.questions.length * POINTS;
const pick = (v, lang) => v[lang] || v.tr;
// Benzer görünen adlar (ı/i, büyük/küçük harf) aynı sayılır.
const lower = s => s.toLocaleLowerCase('tr').replace(/ı/g, 'i');

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function ranked(players) {
  return [...players].sort((a, b) => b.points - a.points || a.created.localeCompare(b.created));
}

function publicView(p, players) {
  return {
    id: p.id, nick: p.nick, house: p.house, points: p.points, since: p.created.slice(0, 7),
    played: Object.keys(p.scores).length,
    perfect: QUIZZES.filter(q => p.scores[q.id] === maxOf(q)).length,
    rank: ranked(players).indexOf(p) + 1, players: players.length,
  };
}
const meView = (p, players) => ({ ...publicView(p, players), scores: p.scores });

module.exports = function createGame({ store, str, textProblem, checkToken, isAdmin, hmac, limited, sweep, fail, reply }) {
  const keyHash = k => hmac('player:' + normKey(k));
  const allPlayers = async () => await store.get('players') || [];
  async function currentPlayer(req, players) {
    const k = req.headers.get('x-player-key');
    if (!k) return null;
    const h = keyHash(k);
    return (players || await allPlayers()).find(p => p.keyHash === h) || null;
  }
  async function removePlayer(id) {
    await store.update('players', [], list => list.filter(p => p.id !== id));
  }

  function nickProblem(nick, players) {
    if (!NICK_RE.test(nick)) return 'Takma ad 3-20 karakter olmalı; harf, rakam, boşluk, nokta, tire ya da alt çizgi kullanabilirsin.';
    if (RESERVED.some(w => lower(nick).includes(w))) return 'Bu takma ad kullanılamaz.';
    const t = textProblem([nick]);
    if (t) return t;
    if (players.some(p => lower(p.nick) === lower(nick))) return 'Bu takma ad alınmış; başka bir tane dene.';
    return null;
  }

  async function join(req) {
    const b = await req.body();
    if (str(b.website, 50)) return reply(201, { player: null, key: newKey() });
    const tokenErr = await checkToken(b.token);
    if (tokenErr) fail(400, tokenErr, { retryToken: true });
    const nick = str(b.nick, 20);
    const early = nickProblem(nick, await allPlayers());
    if (early) fail(400, early);
    if (!HOUSES.includes(b.house)) fail(400, 'Önce haneni seç.');
    if (await limited('join', req.who, 3, 864e5)) fail(429, 'Bugün bu bağlantıdan çok fazla profil açıldı. Yarın tekrar dene.');

    const key = newKey();
    const p = { id: randB32(10), keyHash: keyHash(key), nick, house: b.house, created: new Date().toISOString().slice(0, 10), scores: {}, points: 0 };
    const players = await store.update('players', [], list => {
      const err = nickProblem(nick, list);
      if (err) fail(400, err);
      list.push(p);
    });
    return reply(201, { player: meView(players.find(x => x.id === p.id), players), key });
  }

  async function startQuiz(req, id, lang) {
    const players = await allPlayers();
    const p = await currentPlayer(req, players);
    if (!p) fail(401, 'Quiz çözmek için önce profil oluştur.');
    const quiz = QUIZZES.find(q => q.id === id) || fail(404, 'Bulunamadı.');
    if (await limited('start', p.id, 30, 36e5)) fail(429, 'Bir saatte çok fazla quiz başlattın. Biraz mola ver :)');

    const qs = shuffle(quiz.questions.map((_, i) => i)).map(qi => ({ qi, opts: shuffle(quiz.questions[qi].a.map((_, i) => i)) }));
    const aid = crypto.randomBytes(12).toString('base64url');
    await store.set(`attempts/${aid}`, { player: p.id, quiz: quiz.id, qs, lang, answers: [], started: Date.now() });
    if (Math.random() < 0.05) sweep('attempts/', a => Date.now() - a.started > ATTEMPT_TTL);

    return {
      attempt: aid, title: pick(quiz.title, lang), max: maxOf(quiz), best: p.scores[quiz.id] ?? null,
      questions: qs.map(({ qi, opts }) => ({
        q: pick(quiz.questions[qi].q, lang),
        choices: opts.map(o => pick(quiz.questions[qi].a[o], lang)),
      })),
    };
  }

  async function answer(req, aid) {
    if (!/^[\w-]{16}$/.test(aid)) fail(410, 'Bu quizin süresi doldu; yeniden başlat.');
    const p = await currentPlayer(req);
    const b = await req.body();
    let result;
    // Koşullu yazma sayesinde aynı soruya gelen ikinci cevap reddedilir.
    const a = await store.update(`attempts/${aid}`, null, a => {
      if (!a || !p || a.player !== p.id || a.done || Date.now() - a.started > ATTEMPT_TTL) fail(410, 'Bu quizin süresi doldu; yeniden başlat.');
      const n = a.answers.length;
      if (b.index !== n) fail(409, 'Bu soru zaten cevaplandı.');
      const quiz = QUIZZES.find(q => q.id === a.quiz);
      const { qi, opts } = a.qs[n];
      const question = quiz.questions[qi];
      const right = opts.indexOf(question.c);
      const ok = Number.isInteger(b.choice) && b.choice === right;
      a.answers.push(ok);
      if (a.answers.length === a.qs.length) a.done = true;
      result = { correct: ok, answer: right, explain: pick(question.e, a.lang) };
    });
    if (!a.done) return result;

    await store.del(`attempts/${aid}`);
    const quiz = QUIZZES.find(q => q.id === a.quiz);
    const score = a.answers.filter(Boolean).length * POINTS;
    let before = 0;
    const players = await store.update('players', [], list => {
      const me = list.find(x => x.id === p.id);
      if (!me) return;
      before = me.points;
      me.scores[quiz.id] = Math.max(me.scores[quiz.id] ?? 0, score);
      me.points = Object.values(me.scores).reduce((s, v) => s + v, 0);
    });
    const me = players.find(x => x.id === p.id) || p;
    return {
      ...result, done: true, score, max: maxOf(quiz), best: me.scores[quiz.id] ?? score,
      gained: me.points - before, points: me.points, rank: ranked(players).indexOf(me) + 1,
    };
  }

  function leaderboard(players) {
    const houses = HOUSES.map(h => {
      const members = players.filter(p => p.house === h);
      return { house: h, members: members.length, points: members.reduce((s, p) => s + p.points, 0) };
    }).sort((a, b) => b.points - a.points);
    const top = ranked(players).slice(0, 25).map((p, i) => ({ id: p.id, nick: p.nick, house: p.house, points: p.points, rank: i + 1 }));
    return { top, houses, players: players.length };
  }

  // Bu modüle ait olmayan bir istekte undefined döner.
  return async function handle(req, resource, id, action) {
    const lang = req.url.searchParams.get('lang') === 'en' ? 'en' : 'tr';
    const method = req.method;

    if (resource === 'players' && method === 'POST' && !id) return join(req);

    if (resource === 'login' && method === 'POST') {
      if (await limited('login', req.who, 10, 36e5)) fail(429, 'Çok fazla deneme. Bir saat sonra tekrar dene.');
      const b = await req.body();
      const players = await allPlayers();
      const p = normKey(b.key).length === 20 && players.find(x => x.keyHash === keyHash(b.key));
      if (!p) fail(401, 'Kurtarma kodu geçersiz.');
      return { player: meView(p, players) };
    }

    if (resource === 'me') {
      const players = await allPlayers();
      const p = await currentPlayer(req, players);
      if (!p) fail(401, 'Profil bulunamadı.');
      if (method === 'GET') return meView(p, players);
      if (method === 'DELETE') { await removePlayer(p.id); return { ok: true }; }
    }

    if (resource === 'players' && id) {
      const players = await allPlayers();
      const p = players.find(x => x.id === id) || fail(404, 'Profil bulunamadı.');
      if (method === 'GET') return publicView(p, players);
      if (method === 'DELETE') {
        if (!isAdmin(req)) fail(403, 'Takım anahtarı gerekli.');
        await removePlayer(p.id);
        return { ok: true };
      }
    }

    if (resource === 'leaderboard' && method === 'GET') return leaderboard(await allPlayers());

    if (resource === 'quizzes' && method === 'GET' && !id) {
      return QUIZZES.map(q => ({ id: q.id, title: pick(q.title, lang), blurb: pick(q.blurb, lang), count: q.questions.length, max: maxOf(q) }));
    }
    if (resource === 'quizzes' && id && action === 'start' && method === 'POST') return startQuiz(req, id, lang);
    if (resource === 'attempts' && id && action === 'answer' && method === 'POST') return answer(req, id);

    return undefined;
  };
};
