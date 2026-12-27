// The AI prompt as a .txt file: the phone's share sheet when it takes files, else a download.
export async function sharePromptFile(text: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([text], 'shield-ai-prompt.txt', { type: 'text/plain' });
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}
