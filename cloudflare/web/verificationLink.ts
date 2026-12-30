// The link is parsed locally and is never fetched or sent to the pilot server.
export function verificationCodeFromLink(raw:string, authDomain:string):string|null {
  try {
    let link=new URL(raw.trim());
    if (link.hostname!==authDomain && link.searchParams.has('url')) {
      const nested=link.searchParams.get('url');
      if (!nested) return null;
      link=new URL(nested);
    }
    if (link.protocol!=='https:' || link.hostname!==authDomain || link.pathname!=='/__/auth/action') return null;
    const mode=link.searchParams.get('mode');
    if (mode && mode!=='verifyEmail') return null;
    const code=link.searchParams.get('oobCode');
    return code && /^[A-Za-z0-9_-]{10,2048}$/.test(code) ? code : null;
  } catch { return null; }
}
