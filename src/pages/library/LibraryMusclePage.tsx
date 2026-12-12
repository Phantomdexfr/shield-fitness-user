import { useEffect, useMemo, useState } from 'preact/hooks';
import { useLocation, useParams } from 'wouter-preact';
import { t, type StringKey } from '../../i18n';
import { useFeature } from '../../app/flags';
import { goBack } from '../../app/navBack';
import { exercisesRepo } from '../../data/repos/exercises';
import { getEquipmentPreset, listMachines } from '../../data/repos/library';
import { loadPersonal } from '../../data/repos/personal';
import { hiddenSlugs } from '../../shared/personal';
import type { ExerciseRow, Machine } from '../../dataset/loader';
import type { EquipmentPreset } from '../../shared/equipment';
import { EmptyState, Row, SubPageHeader } from '../../ui/components';
import { SearchBox } from '../../ui/search/SearchBox';
import { BodyPicker, isMuscle, viewsOf, type View } from '../../ui/body';
import { useFigureSex } from '../../ui/body/useFigureSex';
import { BACK_FIRST, groupOfRow, refineExercises } from './libraryState';

const nice = (raw: string): string => (raw ? raw.charAt(0).toUpperCase() + raw.slice(1).replace(/_/g, ' ') : raw);

/** Phase 138 (`/library/muscle/:id`): one muscle's own page, opened from the Library strip. Title and count, search inside the muscle,
 *  the list grouped by category, and a small figure with the muscle lit. The Body tab's `/muscle/:id` is a different page and stays. */
export default function LibraryMusclePage() {
  const { id = '' } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const known = isMuscle(id);
  const [sex] = useFigureSex();
  const equipmentOn = useFeature('equipment_mode');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ExerciseRow[] | undefined>();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [preset, setPreset] = useState<EquipmentPreset>('gym');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getEquipmentPreset().then(setPreset, () => undefined);
    listMachines().then(setMachines, () => undefined);
    loadPersonal().then((p) => setHidden(hiddenSlugs(p)), () => undefined);
  }, []);
  useEffect(() => {
    let live = true;
    exercisesRepo.fuzzy(q, {}).then(
      (r) => live && (setHits(r.hits.map((h) => h.row)), setFailed(false)),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [q]);

  const rows = useMemo(
    () => (hits && known ? refineExercises(hits, { tab: 'exercises', q: '' }, equipmentOn ? preset : 'gym').filter((r) => groupOfRow(r) === id && !hidden.has(r.slug)) : []),
    [hits, known, id, equipmentOn, preset, hidden],
  );
  const groups = useMemo(() => {
    const m = new Map<string, ExerciseRow[]>();
    for (const r of rows) m.set(r.category, [...(m.get(r.category) ?? []), r]);
    return [...m].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
  }, [rows]);
  const machineName = (slug: string) => machines.find((m) => m.slug === slug)?.name ?? slug;
  const title = known ? t(`muscle.${id}` as StringKey) : t('page.library.title');
  const views = known ? viewsOf(id) : [];
  const view: View = !BACK_FIRST.has(id) && views.includes('front') ? 'front' : views.includes('back') ? 'back' : 'front';
  const count = rows.length === 1 ? t('lib.count.exercises.one') : t('lib.count.exercises', { n: rows.length });

  return (
    <section class="sf-page-body sf-lib sf-lib--muscle">
      <SubPageHeader title={title} onBack={() => goBack(navigate, '/library')} backLabel={t('lib.muscle.back')} />
      {!known ? (
        <EmptyState icon="info" title={t('lib.muscle.unknown')} actionLabel={t('lib.muscle.back')} onAction={() => navigate('/library')} />
      ) : (
        <>
          <div class="sf-lib__mhead">
            <span class="sf-lib__mtfig" aria-hidden="true">
              <BodyPicker mode="view" size="mini" sex={sex} view={view} emphasis={{ [id]: 'primary' }} />
            </span>
            {hits !== undefined && <p class="sf-lib__count" role="status" aria-live="polite">{count}</p>}
          </div>
          <SearchBox value={q} placeholder={t('lib.muscle.search')} hideLabel onInput={setQ} />
          {failed ? (
            <EmptyState icon="warning" title={t('lib.error')} />
          ) : hits === undefined ? (
            <p class="sf-lib__note" role="status">{t('lib.loading')}</p>
          ) : rows.length === 0 ? (
            <EmptyState icon="magnifying-glass" title={t('lib.empty.title')} hint={t('lib.empty.hint')} actionLabel={q !== '' ? t('lib.empty.clear') : undefined} onAction={() => setQ('')} />
          ) : (
            groups.map(([cat, list]) => (
              <section key={cat} class="sf-lib__grp" aria-labelledby={`lib-mg-${cat}`}>
                <h2 class="sf-lib__grph" id={`lib-mg-${cat}`}>{nice(cat)} <span class="sf-lib__grpn">{list.length}</span></h2>
                <ul class="sf-lib__list">
                  {list.map((r) => (
                    <li key={r.slug} class="sf-lib__row">
                      <Row href={`/exercise/${r.slug}`}>
                        <span class="sf-lib__name">{r.name}</span>
                        <span class="sf-lib__meta">
                          {r.custom ? t('lib.custom') : nice(r.category)}
                          {r.machine ? ` · ${machineName(r.machine)}` : ''}
                        </span>
                      </Row>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </section>
  );
}
