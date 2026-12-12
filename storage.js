// All browser-only saving lives in this file so it can later be replaced by a database.
const GameStore = (() => {
  const KEY = 'game-checker-3000-checks';
  const samples = [
    { id: 'sample-1', name: 'Pixel Garden', result: 'Uncertain', score: 46, sample: true },
    { id: 'sample-2', name: 'Rocket Rooms', result: 'Possible visual match', score: 62, sample: true }
  ];

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function list() {
    return [...read(), ...samples].slice(0, 6);
  }

  function save(check) {
    const checks = read();
    checks.unshift({ ...check, id: crypto.randomUUID(), savedAt: new Date().toISOString() });
    localStorage.setItem(KEY, JSON.stringify(checks.slice(0, 10)));
  }

  return { list, save };
})();
