// `/history/all` (Phase 162).
import { useLocation } from 'wouter-preact';
import { t } from '../../i18n';
import { EmptyState, SubPageHeader } from '../../ui/components';
import { goBack } from '../../app/navBack';
import { AllWorkoutsList } from './AllWorkoutsList';
import { useHistoryData } from './parts';

export default function AllWorkoutsPage() {
  const [, navigate] = useLocation();
  const { load, read, bodyKg } = useHistoryData();
  return (
    <section class="sf-page-body sf-rt">
      <SubPageHeader title={t('page.historyAll.title')} onBack={() => goBack(navigate, '/history')} backLabel={t('sm.back')} />
      {load.status === 'loading' && <p class="sf-lib__note" role="status">{t('hs.loading')}</p>}
      {load.status === 'error' && <EmptyState icon="warning" title={t('hs.error')} actionLabel={t('rb.error.retry')} onAction={read} />}
      {load.status === 'ready' && load.sessions.length === 0 && <EmptyState icon="barbell" title={t('hs.empty.title')} hint={t('hs.empty.body')} />}
      {load.status === 'ready' && load.sessions.length > 0 && <AllWorkoutsList sessions={load.sessions} bodyKg={bodyKg} />}
    </section>
  );
}
