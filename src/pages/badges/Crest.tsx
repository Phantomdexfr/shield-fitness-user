import { t, type StringKey } from '../../i18n';
import { tierClass } from './badgesModel';
import { badgeSvg, type BadgeFamily } from './badgeArt';

/**
 * Badge emblem in the tier colour (Phase 128-b): Strength = shield, Experience = medallion; Unranked and Trained have their own art.
 * The tier name is written under it (never colour alone); the SVG itself is decorative. `unlock` plays the one-off unlock animation
 * (used by the recap finale; off under reduced motion in CSS).
 */
export function Crest({ tier, size = 'md', hideName = false, family = 'strength', trained = false, unlock = false }: { tier: number | null; size?: 'sm' | 'md' | 'lg'; hideName?: boolean; family?: BadgeFamily; trained?: boolean; unlock?: boolean }) {
  const state = tier != null ? 'tier' : trained ? 'trained' : 'unranked';
  const name = tier != null ? t(`badge.tier.${tier}` as StringKey) : trained ? t('badge.state.trained') : t('badge.unranked');
  const cls = `sf-bd__crest sf-bd__crest--${size} ${tier == null && trained ? 'sf-bd__t--trained' : tierClass(tier)}${unlock ? ' sf-bd__unlock' : ''}`;
  return (
    <span class={cls} data-family={family} data-state={state}>
      <span class="sf-bd__art-box" dangerouslySetInnerHTML={{ __html: badgeSvg(family, state, tier ?? 0) }} />
      {!hideName && <span class="sf-bd__crest-name">{name}</span>}
    </span>
  );
}
