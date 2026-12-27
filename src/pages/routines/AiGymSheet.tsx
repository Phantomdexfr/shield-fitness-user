// "Use gym photos" (Phase 194): copy the photo prompt, paste the chatbot's `SFGYM1` line, check. Nothing is stored here.
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { Button, Field, Sheet } from '../../ui/components';
import { buildPhotoPrompt, readGymCode } from '../../shared/aiPlan/gym';
import { copyWithFallback } from '../aiReview/copyText';

interface Props {
  machineSlugs: readonly string[];
  onRead: (on: string[], ignored: string[]) => void;
  onClose: () => void;
}

export function AiGymSheet({ machineSlugs, onRead, onClose }: Props) {
  const [text, setText] = useState('');
  const [none, setNone] = useState(false);
  const [copy, setCopy] = useState<'copied' | 'selected' | null>(null);
  const promptRef = useRef<HTMLPreElement>(null);
  const prompt = buildPhotoPrompt(machineSlugs);

  useEffect(() => {
    if (copy === 'selected' && promptRef.current) window.getSelection()?.selectAllChildren(promptRef.current);
  }, [copy]);

  const check = () => {
    const result = readGymCode(text, machineSlugs);
    if (!result.ok) return setNone(true);
    onRead(result.on, result.unknown);
  };

  return (
    <Sheet open onClose={onClose} title={t('ai.gym.title')}>
      <div class="sf-rt__menu sf-ai">
        <Button variant="secondary" onPress={() => void copyWithFallback(prompt, { clipboard: navigator.clipboard, execCopy: () => false }).then(setCopy)}>
          {t('ai.gym.copy')}
        </Button>
        {copy === 'copied' && <p class="sf-lib__note" role="status">{t('ai.build.copied')}</p>}
        {copy === 'selected' && (
          <>
            <p class="sf-lib__note" role="status">{t('ai.build.selected')}</p>
            <pre ref={promptRef} class="sf-ai__prompt">{prompt}</pre>
          </>
        )}
        <p class="sf-lib__note">{t('ai.build.privacy')}</p>
        <Field id="ai-gym-code" label={t('ai.gym.label')}>
          <textarea
            id="ai-gym-code"
            class="sf-input sf-ai__code"
            rows={4}
            autocapitalize="off"
            autocomplete="off"
            spellcheck={false}
            value={text}
            onInput={(e) => {
              setText((e.currentTarget as HTMLTextAreaElement).value);
              setNone(false);
            }}
          />
        </Field>
        {none && <p class="sf-rt__err" role="alert">{t('ai.gym.none')}</p>}
        <Button disabled={text.trim() === ''} onPress={check}>{t('ai.gym.check')}</Button>
      </div>
    </Sheet>
  );
}
