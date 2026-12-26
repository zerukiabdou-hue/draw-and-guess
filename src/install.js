// Android download: the APK when it has been uploaded to public/, otherwise installing the web app
let prompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });

export const hasApk = async () => {
  try {
    const res = await fetch('/doodlio.apk', { method: 'HEAD' });
    return res.ok && !res.headers.get('content-type')?.includes('text/html');
  } catch { return false; }
};
export async function installApp() {
  if (!prompt) return false;
  await prompt.prompt();
  prompt = null;
  return true;
}
