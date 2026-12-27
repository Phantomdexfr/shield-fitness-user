import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { Button, Chip, EmptyState, ProgressBar, Sheet, SubPageHeader, Row } from '../../ui/components';
import { BodyPicker, type Sex as FigureSex, type View } from '../../ui/body';
import { useFigureSex } from '../../ui/body/useFigureSex';
import { StatTile } from '../../ui/charts';
import { useUx } from '../../ui/useUx';
import { confirmSets, getProfile, loadBadgeState, saveProfile, type BadgeState } from '../../data/repos/badges';
import { BADGE_GROUPS, type BadgeResult, type MuscleBadge, type Trained } from '../../shared/badges';
import { dayLabel } from '../history/dayText';
import { Crest } from './Crest';
import { ProfileForm } from './ProfileForm';
import { TIER_IDS, confirmKeys, experienceRows, experienceTiers, figureTiers, pct, rankedRows, round1, round2, strongestWeakest, tierClass, unrankedCount, trainedRows, withTrained } from './badgesModel';
import { goBack } from '../../app/navBack';
import { viewingId } from '../../data/local';

type Layer = 'strength' | 'experience';
type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; state: BadgeState };

const muscleName = (id: string): string => t(`muscle.${id}` as StringKey);
const tierName = (n: number | null): string => (n == null ? t('badge.unranked') : t(`badge.tier.${n}` as StringKey));

/** "6 sets" or "3 sets, 30 min timed". */
function trainedText(x: Trained): string {
  const sets = x.sets === 1 ? t('badge.trained.sets_one') : t('badge.trained.sets', { n: x.sets });
  const min = Math.round(x.seconds / 60);
  return min > 0 ? t('badge.trained.time', { sets, m: min }) : sets;
}

/** Worked muscles without a tier, with their experience tier. */
function TrainedList({ state, muscles, onPick, family = 'strength' }: { state: BadgeState; muscles?: BadgeResult['muscles']; onPick?: (id: string) => void; family?: Layer }) {
  const list = trainedRows(state.trained, muscles);
  if (list.length === 0) return null;
  return (
    <section class="sf-bd__sec" aria-label={t('badge.trained.title')}>
      <h2 class="sf-bd__h">{t('badge.trained.title')}</h2>
      <ul class="sf-bd__rows">
        {list.map(([id, x]) => {
          const exp = state.experience[id];
          const body = (
            <>
              <Crest tier={null} trained family={family} size="sm" hideName />
              <span class="sf-bd__grow">{muscleName(id)}</span>
              <span class="sf-bd__val">{trainedText(x)}{exp ? ` - ${t('badge.exp.title')}: ${tierName(exp.tier)}` : ''}</span>
            </>
          );
          return <li key={id}>{onPick ? <button type="button" class="sf-bd__row sf-bd__btn" onClick={() => onPick(id)}>{body}</button> : <div class="sf-bd__row">{body}</div>}</li>;
        })}
      </ul>
    </section>
  );
}

function MuscleSheet({ state, result, id, onClose, onWeak, layer }: { state: BadgeState; result: BadgeResult; id: string | null; onClose: () => void; onWeak: () => void; layer: Layer }) {
  const m: MuscleBadge | undefined = id ? result.muscles[id] : undefined;
  const ladderName = (lid: string): string => state.data.ladders.find((l) => l.ladderId === lid)?.name ?? lid;
  const exp = id ? result.experience.muscles[id] : undefined;
  const rust = id ? result.rust[id] : undefined;
  const worked = id ? state.trained[id] : undefined;
  const expTier = exp && exp.mp > 0 ? exp.tier : null;
  const shownTier = layer === 'experience' ? expTier : (m?.tier ?? null);
  const state_ = shownTier != null ? tierName(shownTier) : worked ? t('badge.state.trained') : tierName(null);
  // Phase 154 (Premium only): one even sheet. Same facts as the Classic sheet below, in a fixed order, with the button pinned.
  const premium = useUx('layout') === 'premium';
  const viewing = !!viewingId(); // Phase 204: nothing to train from their sheet
  if (premium) {
    const ranked = m?.tier != null;
    const next = ranked ? m.next : null;
    const best = ranked ? m.best : null;
    const notes: string[] = [];
    if (m && !ranked) {
      notes.push(t('badge.sheet.unranked'));
      if (m.suggest.length > 0) notes.push(t('badge.sheet.suggest', { lifts: m.suggest.map(ladderName).join(', ') }));
    }
    if (id && !m) notes.push(t('badge.sheet.no_test'));
    if (next) notes.push(t('badge.sheet.need', { tier: tierName(next.tier), bw: round1(result.bodyweightKg), x: round2(next.ratio), kg: Math.round(next.thresholdKg), lift: ladderName(next.ladderId) }));
    if (ranked && !next) notes.push(t('badge.sheet.top'));
    if (ranked && m.held) notes.push(t(`badge.held.${m.held}`));
    if (best?.best) notes.push(t('badge.sheet.best', { lift: ladderName(best.ladderId), e1rm: Math.round(best.best.e1rm), day: dayLabel(best.best.day) }));
    if (ranked && m.peak != null && m.peak > (m.tier ?? 0)) notes.push(t('badge.sheet.peak', { tier: tierName(m.peak) }));
    if (worked) notes.push(t('badge.sheet.trained', { what: trainedText(worked) }));
    if (result.estimated && ranked) notes.push(t('badge.estimated.short'));
    const rusty = rust?.rusty && rust.daysSince != null ? t('badge.sheet.rusty', { n: rust.daysSince }) : null;
    return (
      <Sheet open={id !== null} onClose={onClose} title={id ? muscleName(id) : ''} footer={id && !viewing ? <Button variant="secondary" fullWidth onPress={onWeak}>{t('badge.sheet.train')}</Button> : undefined}>
        {id && (
          <div class="sf-bd sf-bd--sheet">
            <div class="sf-bd__head">
              <Crest tier={shownTier} size="lg" hideName family={layer} trained={shownTier == null && !!worked} />
              <p class="sf-bd__line">{t('badge.sheet.line', { muscle: muscleName(id), tier: state_ })}</p>
            </div>
            <div class="sf-bd__tiles">
              <StatTile countUp={false} label={t('badge.tile.next')} value={next ? tierName(next.tier) : ranked ? t('badge.tile.top') : '–'} />
              <StatTile countUp={false} label={t('badge.tile.best')} value={best?.best ? Math.round(best.best.e1rm) : '–'} {...(best?.best ? { unit: 'kg' } : {})} />
              <StatTile countUp={false} label={t('badge.exp.title')} value={exp ? tierName(exp.tier) : '–'} />
            </div>
            {next && (
              <section class="sf-bd__sec" aria-label={t('badge.layer.strength')}>
                <h3 class="sf-bd__h">{t('badge.layer.strength')}</h3>
                <ProgressBar value={m!.progress ?? 0} label={t('badge.sheet.progress_aria', { muscle: muscleName(id) })} />
                <p class="sf-bd__note">{t('badge.sheet.to_next', { pct: pct(m!.progress), tier: tierName(next.tier) })}</p>
              </section>
            )}
            {exp && (
              <section class="sf-bd__sec" aria-label={t('badge.exp.title')}>
                <h3 class="sf-bd__h">{t('badge.exp.title')}</h3>
                <ProgressBar value={exp.progress} label={t('badge.exp.aria', { muscle: muscleName(id) })} />
                <p class="sf-bd__note">{exp.toNext > 0 ? t(Math.ceil(exp.toNext) === 1 ? 'badge.exp.line_one' : 'badge.exp.line', { tier: tierName(exp.tier), n: Math.ceil(exp.toNext), next: tierName(exp.tier + 1) }) : t('badge.exp.top', { tier: tierName(exp.tier) })}</p>
              </section>
            )}
            {m && m.candidates.length > 0 && (
              <section class="sf-bd__sec" aria-label={t('badge.sheet.lifts')}>
                <h3 class="sf-bd__h">{t('badge.sheet.lifts')}</h3>
                <ul class="sf-bd__rows">
                  {m.candidates.slice(0, 4).map((c) => (
                    <li key={c.ladderId} class="sf-bd__row sf-bd__lift">
                      <span class="sf-bd__grow">{c.name}</span>
                      <span class="sf-bd__val">{c.best ? t('badge.sheet.e1rm', { kg: Math.round(c.best.e1rm) }) : t('badge.sheet.notlogged')}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {(rusty || notes.length > 0) && (
              <section class="sf-bd__sec" aria-label={t('badge.sheet.notes')}>
                <h3 class="sf-bd__h">{t('badge.sheet.notes')}</h3>
                {rusty && <p class="sf-bd__rust" role="status">{rusty}</p>}
                {notes.map((n) => <p key={n} class="sf-bd__note">{n}</p>)}
              </section>
            )}
          </div>
        )}
      </Sheet>
    );
  }
  return (
    <Sheet open={id !== null} onClose={onClose} title={id ? muscleName(id) : ''}>
      {id && (
        <div class="sf-bd">
          <Crest tier={shownTier} size="lg" hideName family={layer} trained={shownTier == null && !!worked} />
          <p class="sf-bd__line">{t('badge.sheet.line', { muscle: muscleName(id), tier: state_ })}</p>
          {worked && <p class="sf-bd__note">{t('badge.sheet.trained', { what: trainedText(worked) })}</p>}
          {result.estimated && m?.tier != null && <p class="sf-bd__note">{t('badge.estimated.short')}</p>}
          {!m ? (
            <p class="sf-bd__note">{t('badge.sheet.no_test')}</p>
          ) : m.tier == null ? (
            <>
              <p class="sf-bd__note">{t('badge.sheet.unranked')}</p>
              {m.suggest.length > 0 && <p class="sf-bd__note">{t('badge.sheet.suggest', { lifts: m.suggest.map(ladderName).join(', ') })}</p>}
            </>
          ) : (
            <>
              {m.next ? (
                <>
                  <ProgressBar value={m.progress ?? 0} label={t('badge.sheet.progress_aria', { muscle: muscleName(id) })} />
                  <p class="sf-bd__note">{t('badge.sheet.to_next', { pct: pct(m.progress), tier: tierName(m.next.tier) })}</p>
                  <p class="sf-bd__note">{t('badge.sheet.need', { tier: tierName(m.next.tier), bw: round1(result.bodyweightKg), x: round2(m.next.ratio), kg: Math.round(m.next.thresholdKg), lift: ladderName(m.next.ladderId) })}</p>
                </>
              ) : (
                <p class="sf-bd__note">{t('badge.sheet.top')}</p>
              )}
              {m.best?.best && (
                <p class="sf-bd__note">{t('badge.sheet.best', { lift: ladderName(m.best.ladderId), e1rm: Math.round(m.best.best.e1rm), day: dayLabel(m.best.best.day) })}</p>
              )}
              {m.held && <p class="sf-bd__note">{t(`badge.held.${m.held}`)}</p>}
              {m.peak != null && m.peak > (m.tier ?? 0) && <p class="sf-bd__note">{t('badge.sheet.peak', { tier: tierName(m.peak) })}</p>}
            </>
          )}
          {rust?.rusty && rust.daysSince != null && <p class="sf-bd__rust" role="status">{t('badge.sheet.rusty', { n: rust.daysSince })}</p>}
          {exp && (
            <>
              <h3 class="sf-bd__h">{t('badge.exp.title')}</h3>
              <ProgressBar value={exp.progress} label={t('badge.exp.aria', { muscle: muscleName(id) })} />
              <p class="sf-bd__note">{exp.toNext > 0 ? t(Math.ceil(exp.toNext) === 1 ? 'badge.exp.line_one' : 'badge.exp.line', { tier: tierName(exp.tier), n: Math.ceil(exp.toNext), next: tierName(exp.tier + 1) }) : t('badge.exp.top', { tier: tierName(exp.tier) })}</p>
            </>
          )}
          {m && m.candidates.length > 0 && (
            <>
              <h3 class="sf-bd__h">{t('badge.sheet.lifts')}</h3>
              <ul class="sf-bd__rows">
                {m.candidates.slice(0, 4).map((c) => (
                  <li key={c.ladderId} class="sf-bd__row">
                    <span>{c.name}</span>
                    <span class="sf-bd__val">{c.best ? t('badge.sheet.e1rm', { kg: Math.round(c.best.e1rm) }) : t('badge.sheet.notlogged')}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {!viewing && <Button variant="secondary" onPress={onWeak}>{t('badge.sheet.train')}</Button>}
        </div>
      )}
    </Sheet>
  );
}

/** `/profile/muscles`: bodyweight-relative strength tiers per muscle, group and overall. */
export function BadgesView({ layer }: { layer: Layer }) {
  const [, navigate] = useLocation();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [sex, setSex] = useFigureSex();
  const [view, setView] = useState<View>('front');
  const [picked, setPicked] = useState<string | null>(null);
  const viewing = !!viewingId(); // Phase 204: read only in a view

  const read = () => {
    setLoad({ status: 'loading' });
    loadBadgeState().then((state) => setLoad(state ? { status: 'ready', state } : { status: 'error' }), () => setLoad({ status: 'error' }));
  };
  useEffect(read, []);

  const state = load.status === 'ready' ? load.state : null;
  const result = state && state.result.status === 'ok' ? state.result : null;
  const tiers = useMemo(() => (result && state ? withTrained(layer === 'experience' ? experienceTiers(result) : figureTiers(result), state.trained) : {}), [result, state, layer]);
  const rows = useMemo(() => (result ? rankedRows(result) : []), [result]);
  const expRows = useMemo(() => (result ? experienceRows(result) : []), [result]);
  const isExp = layer === 'experience';

  const head = <SubPageHeader title={t(isExp ? 'page.experience.title' : 'page.badges.title')} onBack={() => goBack(navigate, '/body')} backLabel={t('sm.back')} />;
  if (load.status === 'loading') return <div class="sf-bd">{head}<p class="sf-bd__note" role="status">{t('badge.loading')}</p></div>;
  if (load.status === 'error' || !state) return <div class="sf-bd">{head}<p class="sf-bd__note" role="alert">{t('badge.error')}</p><Button onPress={read}>{t('badge.retry')}</Button></div>;

  if (viewing && (state.profile.skipped || !result)) {
    return (
      <div class="sf-bd">
        {head}
        <EmptyState title={t('sp.view.nobadges')} />
        <TrainedList state={state} />
      </div>
    );
  }
  if (state.profile.skipped) {
    return (
      <div class="sf-bd">
        {head}
        <EmptyState title={t('badge.hidden.title')} hint={t('badge.hidden.hint')} actionLabel={t('badge.hidden.go')} onAction={async () => { await saveProfile({ ...(await getProfile()), skipped: false }); read(); }} />
      </div>
    );
  }
  if (!result) {
    return (
      <div class="sf-bd">
        {head}
        <h2 class="sf-bd__h">{t('badge.form.title')}</h2>
        <ProfileForm
          initialSex={state.profile.sex}
          initialKg={state.bodyweightKg}
          firstRun
          onDone={read}
          onSkip={async () => { await saveProfile({ ...(await getProfile()), skipped: true }); read(); }}
        />
        {Object.keys(state.trained).length > 0 && <p class="sf-bd__note">{t('badge.trained.prompt')}</p>}
        <TrainedList state={state} />
        <p class="sf-bd__note">{t('badge.limits')}</p>
      </div>
    );
  }

  const order = BADGE_GROUPS as readonly string[];
  const sw = strongestWeakest(result.groups, order);
  const noneRanked = (isExp ? expRows.length === 0 : rows.length === 0) && Object.keys(state.trained).length === 0;
  const confirm = confirmKeys(result);

  return (
    <div class="sf-bd">
      {head}
      {!viewing && <Row label={t('badge.settings')} href="/settings/badges" />}

      <section class="sf-bd__card" aria-label={t('badge.overall.title')}>
        {isExp ? (
          <>
            <Crest tier={result.experience.overall} size="lg" hideName family="experience" />
            <div class="sf-bd__card-text">
              <strong>{result.experience.overall == null ? t('badge.exp.none') : t('badge.exp.overall', { tier: tierName(result.experience.overall) })}</strong>
              <span class="sf-bd__note">{t('badge.exp.explain')}</span>
            </div>
          </>
        ) : (
          <>
            <Crest tier={result.overall.tier} size="lg" hideName />
            <div class="sf-bd__card-text">
              <strong>{t('badge.overall.line', { tier: tierName(result.overall.tier) })}</strong>
              {result.overall.tier != null && result.overall.provisional && <span class="sf-bd__note">{t('badge.overall.provisional', { n: result.overall.rankedGroups })}</span>}
              <span class="sf-bd__note">{t('badge.at_bw', { kg: round1(result.bodyweightKg) })}</span>
              {result.estimated && <span class="sf-bd__est">{t('badge.estimated')}</span>}
              <span class="sf-bd__note">{t('badge.strength.explain')}</span>
            </div>
          </>
        )}
      </section>

      {noneRanked && <EmptyState title={t('badge.empty.title')} {...(viewing ? {} : { hint: t('badge.empty.hint'), actionLabel: t('badge.empty.go'), onAction: () => navigate('/train') })} />}

      <div class="sf-rt__chips" role="group" aria-label={t('badge.layer.aria')}>
        <Chip selected={!isExp} onPress={() => { if (isExp) navigate('/profile/muscles', { replace: true }); }}>{t('badge.layer.strength')}</Chip>
        <Chip selected={isExp} onPress={() => { if (!isExp) navigate('/profile/experience', { replace: true }); }}>{t('badge.layer.experience')}</Chip>
      </div>
      <BodyPicker mode="heat" sex={sex} view={view} onSexChange={setSex} onViewChange={setView} onSelect={(id) => setPicked(id)} tier={tiers} />
      <div class="sf-bd__legend" role="group" aria-label={t('badge.legend')}>
        <span class="sf-bd__key"><span class="sf-bd__sw sf-bd__sw--trained" aria-hidden="true" />{t('badge.state.trained')}</span>
        {TIER_IDS.map((n) => (
          <span key={n} class="sf-bd__key"><span class={`sf-bd__sw ${tierClass(n)}`} aria-hidden="true" />{tierName(n)}</span>
        ))}
      </div>
      {!isExp && unrankedCount(result) > 0 && <p class="sf-bd__note">{t('badge.unranked_count', { n: unrankedCount(result) })}</p>}

      {isExp && expRows.length > 0 && (
        <section class="sf-bd__sec" aria-label={t('badge.exp.list')}>
          <h2 class="sf-bd__h">{t('badge.exp.list')}</h2>
          <ul class="sf-bd__rows">
            {expRows.map((e) => (
              <li key={e.id}>
                <button type="button" class="sf-bd__row sf-bd__btn" onClick={() => setPicked(e.id)}>
                  <Crest tier={e.tier} size="sm" hideName family="experience" />
                  <span class="sf-bd__grow">{muscleName(e.id)}</span>
                  <span class="sf-bd__val">{tierName(e.tier)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!isExp && rows.length > 0 && (
        <section class="sf-bd__sec" aria-label={t('badge.list.title')}>
          <h2 class="sf-bd__h">{t('badge.list.title')}</h2>
          <ul class="sf-bd__rows">
            {rows.map((m) => (
              <li key={m.id}>
                <button type="button" class="sf-bd__row sf-bd__btn" onClick={() => setPicked(m.id)}>
                  <Crest tier={m.tier} size="sm" hideName />
                  <span class="sf-bd__grow">{muscleName(m.id)}</span>
                  <span class="sf-bd__val">{tierName(m.tier)}{result.rust[m.id]?.rusty ? ` - ${t('badge.rusty')}` : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TrainedList state={state} muscles={result.muscles} onPick={setPicked} family={layer} />

      {!isExp && (
      <section class="sf-bd__sec" aria-label={t('badge.groups.title')}>
        <h2 class="sf-bd__h">{t('badge.groups.title')}</h2>
        <ul class="sf-bd__rows">
          {order.map((g) => {
            const b = result.groups[g];
            if (!b) return null;
            const worked = b.tier == null && Object.keys(state.trained).some((id) => (state.groupsMap[g] ?? []).includes(id));
            const share = b.rankingLadders > 0 ? b.rankedLadders / b.rankingLadders : 0;
            return (
              <li key={g} class="sf-bd__row sf-bd__row--col">
                <span class="sf-bd__row-top"><Crest tier={b.tier} size="sm" hideName /><span class="sf-bd__grow">{muscleName(g)}</span><span class="sf-bd__val">{worked ? t('badge.state.trained') : tierName(b.tier)}</span></span>
                <ProgressBar value={share} label={t('badge.groups.aria', { group: muscleName(g) })} />
                <span class="sf-bd__note">{t('badge.groups.lifts', { a: b.rankedLadders, b: b.rankingLadders })}</span>
              </li>
            );
          })}
        </ul>
      </section>
      )}

      {!isExp && sw && (
        <section class="sf-bd__sec" aria-label={t('badge.sw.title')}>
          <h2 class="sf-bd__h">{t('badge.sw.title')}</h2>
          <p class="sf-bd__note">{t('badge.sw.strong', { group: muscleName(sw.strong), tier: tierName(result.groups[sw.strong]!.tier) })}</p>
          <p class="sf-bd__note">{t('badge.sw.weak', { group: muscleName(sw.weak), tier: tierName(result.groups[sw.weak]!.tier) })}</p>
          <Button variant="secondary" onPress={() => navigate('/heatmap')}>{t('badge.sw.go')}</Button>
        </section>
      )}

      {!viewing && !isExp && confirm.length > 0 && (
        <section class="sf-bd__sec" aria-label={t('badge.confirm.title')}>
          <h2 class="sf-bd__h">{t('badge.confirm.title')}</h2>
          <p class="sf-bd__note">{t('badge.confirm.body', { n: confirm.length })}</p>
          <Button variant="secondary" onPress={async () => { await confirmSets(confirm); read(); }}>{t('badge.confirm.yes')}</Button>
        </section>
      )}

      <p class="sf-bd__note">{t('badge.limits')}</p>

      <MuscleSheet state={state} result={result} id={picked} onClose={() => setPicked(null)} onWeak={() => { const id = picked; setPicked(null); if (id) navigate(`/muscle/${id}`); }} layer={layer} />
    </div>
  );
}

/** `/profile/muscles`: the Strength (shield) page. The Experience page is `ExperienceBadgesPage` on `/profile/experience`. */
export default function BadgesPage() {
  return <BadgesView layer="strength" />;
}
