// All games of The Champions League 5.0. Rules yahin se badlo (server aur client dono use karte hain).
// kind: runs (cricket) | score | sets | chess | event (ranking by time/distance/points)
// points: [win, draw, loss] for league table; draws: can a finished match be tied?
const s = (key, name, kind, extra = {}) => ({ key, name, kind, points: [2, 1, 0], draws: false, unit: 'Points', ...extra });

export const SPORTS = [
  s('cricket', 'Cricket', 'runs', { draws: true, unit: 'Runs', overs: 20 }),
  s('football', 'Football', 'score', { draws: true, unit: 'Goals', points: [3, 1, 0] }),
  s('gully-cricket', 'Gully Cricket', 'runs', { draws: true, unit: 'Runs', overs: 6 }),
  s('volleyball', 'Volleyball', 'sets', { unit: 'Sets' }),
  s('basketball', 'Basketball', 'score', { points: [2, 0, 1] }),
  s('badminton', 'Badminton', 'sets', { unit: 'Games' }),
  s('tug-of-war', 'Tug of War', 'score', { unit: 'Rounds' }),
  s('table-tennis', 'Table Tennis', 'sets', { unit: 'Games' }),
  s('pitthu', 'Pitthu', 'score', { draws: true }),
  s('carrom', 'Carrom', 'score'),
  s('chess', 'Chess', 'chess', { draws: true, points: [1, 0.5, 0] }),
  s('gym', 'Gym', 'event'),
  s('athletics', 'Athletics', 'event'),
  s('lawn-tennis', 'Lawn Tennis', 'sets', { unit: 'Sets' }),
  s('pickleball', 'Pickleball', 'sets', { unit: 'Games' }),
  s('kabaddi', 'Kabaddi', 'score', { draws: true }),
  s('rugby', 'Rugby', 'score', { draws: true, points: [4, 2, 0] }),
  s('arm-wrestling', 'Arm Wrestling', 'score', { unit: 'Rounds' }),
];

export const sportOf = (key) => SPORTS.find((x) => x.key === key);
export const CATEGORIES = ['Boys', 'Girls', 'Mixed', 'Open'];
