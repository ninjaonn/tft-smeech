// Which boards open 9 traits, with the fewest units to find. No page, no network: see tests.html.
const NEED = 9, MAX_NEW = 4;

function makeSolver(data) {
  const T = data.traits.length, at = new Map(data.traits.map((t, i) => [t.name, i]));
  const first = data.traits.map(t => t.first), kda = at.get("K/DA");
  const units = new Map(data.units.map(u => [u.id, { ...u, t: u.traits.map(n => at.get(n)) }]));

  // How far each trait is. K/DA counts stars, every other trait counts different champions.
  function count(ids, stars = {}, emblems = {}) {
    const n = new Array(T).fill(0);
    for (const id of new Set(ids)) for (const t of units.get(id).t) n[t] += t === kda ? stars[id] || 1 : 1;
    for (const [name, k] of Object.entries(emblems)) {        // an emblem only works on a unit without that trait
      const t = at.get(name), free = [...new Set(ids)].filter(id => !units.get(id).t.includes(t)).length;
      n[t] += Math.min(k, free);
    }
    return n;
  }
  // skip: traits the game does not count right now (a bug), so they never help.
  const active = (n, skip = []) => data.traits.filter((t, i) => n[i] >= t.first && !skip.includes(t.name)).map(t => t.name);

  function* combos(list, k, from = 0) {
    if (k === 0) { yield []; return; }
    for (let i = from; i <= list.length - k; i++) for (const rest of combos(list, k - 1, i + 1)) yield [list[i], ...rest];
  }

  // Generator, so that the page can stay alive: yields now and then, returns {boards, added, complete}.
  // owned: ids. pinned: owned ids that stay on the board. size: slots. avoidLocked, maxCost: for units to find only.
  function* search({ owned, stars = {}, emblems = {}, pinned = [], size = 9, avoidLocked = true, maxCost = 7, skip = [], budget = 8000, clock = Date.now }) {
    const own = [...new Set(owned)], pin = own.filter(id => pinned.includes(id)), loose = own.filter(id => !pinned.includes(id));
    const pool = [...units.values()].filter(u => u.t.length && !own.includes(u.id) && u.cost <= maxCost && !(avoidLocked && u.lock));
    const boards = [], start = clock();
    let added = null, complete = true, steps = 0;
    const akali = id => units.get(id).name.startsWith("Akali");

    for (let more = Math.max(0, size - own.length); more <= Math.min(MAX_NEW, size - pin.length); more++) {
      for (const some of combos(loose, size - more - pin.length)) {
        const kept = [...pin, ...some];
        if (kept.filter(akali).length > 1) continue;
        const n = count(kept, stars), got = [], twoAkali = kept.some(akali);
        function* add(from, left) {
          if (++steps % 20000 === 0) {
            yield { tried: steps };
            if (clock() - start > budget) complete = false;
          }
          if (!complete) return;
          if (left === 0) {
            const ids = [...kept, ...got.map(u => u.id)], on = active(count(ids, stars, emblems), skip);
            if (on.length >= NEED && boards.length < 4000) boards.push({
              ids, traits: on, add: got.map(u => u.id), off: own.filter(id => !kept.includes(id)),
              cost: got.reduce((s, u) => s + u.cost, 0), locked: got.filter(u => u.lock).length });
            return;
          }
          // What is still missing, cheapest traits first; a unit moves at most 3 traits one step.
          let open = 0; const missing = [];
          for (let t = 0; t < T; t++) {
            if (skip.includes(data.traits[t].name)) continue;
            const gap = first[t] - n[t] - (emblems[data.traits[t].name] || 0);
            if (gap <= 0) open++; else missing.push(gap);
          }
          if (open < NEED) {
            missing.sort((a, b) => a - b);
            let sum = 0;
            for (let i = 0; i < NEED - open; i++) sum += missing[i];
            if (sum > 3 * left) return;
          }
          for (let i = from; i <= pool.length - left; i++) {
            const u = pool[i];
            if (u.name.startsWith("Akali") && (twoAkali || got.some(g => g.name.startsWith("Akali")))) continue;
            for (const t of u.t) n[t]++;
            got.push(u);
            yield* add(i + 1, left - 1);
            got.pop();
            for (const t of u.t) n[t]--;
          }
        }
        yield* add(0, more);
        if (!complete) break;
      }
      if (boards.length) { added = more; break; }
      if (!complete) break;
    }
    boards.sort((a, b) => a.locked - b.locked || b.traits.length - a.traits.length || a.cost - b.cost || (a.add.join() < b.add.join() ? -1 : 1));
    // How often each unit to find is in an answer: the ones worth holding.
    const often = new Map();
    for (const b of boards) for (const id of b.add) often.set(id, (often.get(id) || 0) + 1);
    return { boards, added, complete, often: [...often].sort((a, b) => b[1] - a[1]) };
  }
  const solve = options => { const g = search(options); let r; do r = g.next(); while (!r.done); return r.value; };
  return { units, count, active, search, solve };
}
