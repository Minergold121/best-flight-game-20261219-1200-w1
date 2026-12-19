// missions.js — six sorties over the Terraced Isles, from first rain to the
// storm heart of BARUNA, the Rain Tyrant, and the landing that brings you home.

export const MISSIONS = [
  {
    id: 'first-rain', title: 'MISSION 1 · FIRST RAIN',
    brief: 'Seed 2 dry clouds over Sawahterra. Fly through a glowing ring inside a cloud — the tank does the rest.',
    kind: 'seed', need: 2, wind: 2, gust: 0.15, reward: 400,
  },
  {
    id: 'ring-chain', title: 'MISSION 2 · THE RING CHAIN',
    brief: 'Thread 5 rings up the Gunung Api coast. The volcano thermal will carry you — mind the stall.',
    kind: 'chain', need: 5, wind: 3, gust: 0.3, reward: 650,
  },
  {
    id: 'skim-seed', title: 'MISSION 3 · SKIM & SEED',
    brief: 'Tank first: skim the sea below 30 ft to scoop water, then seed 3 clouds over the dry east fields.',
    kind: 'seed', need: 3, wind: 4, gust: 0.4, reward: 800, skimFirst: true,
  },
  {
    id: 'monsoon-wall', title: 'MISSION 4 · THE MONSOON WALL',
    brief: 'The gust front is here. Seed 3 clouds while the monsoon shoves you sideways — crab into the wind.',
    kind: 'seed', need: 3, wind: 11, gust: 1.0, reward: 1000,
  },
  {
    id: 'baruna', title: 'MISSION 5 · BARUNA, THE RAIN TYRANT',
    brief: 'Seed the 5 storm-heart rings circling Tanjung Layar. Lightning guards the heart — keep moving.',
    kind: 'heart', need: 5, wind: 8, gust: 0.85, reward: 1800, boss: true,
  },
  {
    id: 'home-strip', title: 'MISSION 6 · HOME STRIP',
    brief: 'Bring the Kestrel home: land gently on the Kala Bay strip, heading east, under 140 kt.',
    kind: 'land', need: 1, wind: 3, gust: 0.25, reward: 700,
  },
];

export function freshCampaign() {
  return {
    mission: 0, progress: 0, score: 0, seededTotal: 0, ringsTotal: 0,
    skimmed: false, startedAt: 0, banner: '', bannerUntil: 0, won: false,
  };
}

// Returns a banner string when the sortie completes, else null.
export function noteEvent(campaign, event) {
  const m = MISSIONS[campaign.mission];
  if (!m || campaign.won) return null;
  if (event === 'skim') campaign.skimmed = true;
  const counts =
    (m.kind === 'seed' && event === 'seeded' && (!m.skimFirst || campaign.skimmed)) ||
    (m.kind === 'chain' && event === 'chain') ||
    (m.kind === 'heart' && event === 'heart') ||
    (m.kind === 'land' && event === 'landed');
  if (!counts) return null;
  campaign.progress += 1;
  if (campaign.progress < m.need) return null;
  campaign.score += m.reward;
  campaign.mission += 1;
  campaign.progress = 0;
  campaign.skimmed = false;
  if (campaign.mission >= MISSIONS.length) {
    campaign.won = true;
    return 'THE MONSOON HAS COME — every field is green. You win, Rainmaker.';
  }
  return `${m.title} COMPLETE · +${m.reward} — ${MISSIONS[campaign.mission].title}`;
}

export function medalFor(score, seconds) {
  if (score >= 5200 && seconds < 900) return 'GOLDEN MONSOON';
  if (score >= 4200) return 'SILVER RAIN';
  if (score >= 3000) return 'BRONZE SHOWER';
  return 'DRY SEASON';
}
