// The first-touch capture (liveworkspace/docs/specs/008-telemetry/telemetry.md "Where sign-ups come from"), as one
// inline script for a page's head: every product's marketing layout and editor layout, and liveworkspace.app's.
// It runs before the silent sign-in's bounce, so the landing's address is read before anything can leave it.
//
// On a browser's first landing it keeps where the browser came from in the `lw_first_touch` cookie, and never
// overwrites it. A click on a link to another of liveworkspace's sites carries it along in `lw_ft`, since the apps
// share no parent domain a cookie could live on; a tagged link (with its own utm_source or ref) speaks for itself instead. Nothing at all happens where telemetry may not count: the build's
// telemetry off, the browser asking sites not to track, the app's own telemetry switch off in this browser, a frame,
// a crawler or an automated browser.
//
// The cookie is kept only once the person accepts it (telemetry.md "Consent first", Work Tracker 1946): until the
// `lw_consent` choice says so, the landing is held in the page's memory, and the strip's Accept writes it through
// `window.__lwFirstTouch()`. The script marks `<html data-lw-consent>` (`ask`, `granted`, `denied`, `off`) before the
// first paint, so the strip shows or stays hidden without moving the page.

import { LOCAL_PORTS } from '@liveworkspace/sites';
import {
  FIELD_KEYS,
  FIRST_TOUCH_CARRY_PARAM,
  FIRST_TOUCH_COOKIE,
  FIRST_TOUCH_ENCODED_MAX,
  FIRST_TOUCH_FIELD_MAX,
  FIRST_TOUCH_MAX_AGE_SECONDS,
} from './first-touch';
import {
  CONSENT_ATTRIBUTE,
  CONSENT_COOKIE,
  CONSENT_QUIET_ATTRIBUTE,
  FIRST_TOUCH_COMMIT,
} from './consent';

export type FirstTouchBootOptions = {
  // The build's telemetry gate (NEXT_PUBLIC_TELEMETRY_ENABLED is 'true'): false gives an empty script.
  enabled: boolean;
  // The localStorage key (or keys) of a preferences blob whose `telemetryEnabled: false` is the person's opt-out in
  // this browser: each product's USER_PREFERENCES_STORAGE_KEY; on liveworkspace.app the signed-in account's choice as
  // the site mirrors it, and each app's own key for the site's pages on an app's address. Null for none.
  preferencesKey: string | readonly string[] | null;
  // Paths where the cookie choice strip never shows (an editor's `/embed/…`, one item sized to its tab): marked
  // `data-lw-consent-quiet`. Nothing is kept there until a choice is made elsewhere on the address.
  quietPaths?: RegExp;
};

const STORAGE_KEY = /^[A-Za-z0-9:._-]{1,80}$/;

// The silent sign-in's crawler pattern (@liveworkspace/auth-client/silent), so the two agree on who is a person.
const BOT =
  '/bot|crawl|spider|slurp|mediapartners|facebookexternalhit|embedly|preview|lighthouse/i';

export function firstTouchBootScript(options: FirstTouchBootOptions): string {
  if (!options.enabled) return '';
  const keys =
    options.preferencesKey === null
      ? []
      : typeof options.preferencesKey === 'string'
        ? [options.preferencesKey]
        : [...options.preferencesKey];
  for (const key of keys)
    if (!STORAGE_KEY.test(key)) throw new Error(`unsafe preferences key: ${key}`);
  const sites = JSON.stringify(Object.keys(LOCAL_PORTS));
  const cookie = FIRST_TOUCH_COOKIE;
  const carry = JSON.stringify(FIRST_TOUCH_CARRY_PARAM);
  const k = FIELD_KEYS;
  const quiet = options.quietPaths
    ? `try{if(${options.quietPaths.toString()}.test(l.pathname))r.setAttribute('${CONSENT_QUIET_ATTRIBUTE}','')}catch(e){}`
    : '';
  return (
    `(function(){try{` +
    `var w=window,d=document,l=location,n=navigator,r=d.documentElement,P=${carry},K=${JSON.stringify(keys)};` +
    `if(w.top!==w.self||n.webdriver||${BOT}.test(n.userAgent||''))return;` +
    // The person's opt-out, read again when Accept comes: the browser's signal or a preferences blob with events off.
    `function off(){if(n.globalPrivacyControl===true||n.doNotTrack==='1')return true;` +
    `for(var i=0;i<K.length;i++){try{var pr=w.localStorage.getItem(K[i]);if(pr&&JSON.parse(pr).telemetryEnabled===false)return true}catch(e){}}return false}` +
    `function mark(v){try{r.setAttribute('${CONSENT_ATTRIBUTE}',v)}catch(e){}}` +
    `function read(re){var m=(d.cookie||'').match(re);return m&&m[1]?m[1]:null}` +
    `function get(){return read(/(?:^|;\\s*)${cookie}=([^;]*)/)}` +
    `function clean(v){return v?String(v).toLowerCase().replace(/[^a-z0-9._-]/g,'-').slice(0,${FIRST_TOUCH_FIELD_MAX}):''}` +
    // The registrable domain, so bare and www. share it; a dev port's localhost or an address keeps it to the host.
    `function dom(){var h=l.hostname;return h.indexOf('.')>0&&!/^[0-9.]+$/.test(h)&&h.indexOf(':')<0?';domain='+h.replace(/^www\\./,''):''}` +
    `function set(v){d.cookie='${cookie}='+encodeURIComponent(v)+';path=/;max-age=${FIRST_TOUCH_MAX_AGE_SECONDS};samesite=lax'+(l.protocol==='https:'?';secure':'')+dom()}` +
    `function del(){d.cookie='${cookie}=;path=/;max-age=0'+dom();d.cookie='${cookie}=;path=/;max-age=0'}` +
    `if(off()){mark('off');if(get())del();return}` +
    quiet +
    `var ch=read(/(?:^|;\\s*)${CONSENT_COOKIE}=([^;]*)/),ok=ch==='1',no=ch==='0';mark(ok?'granted':no?'denied':'ask');` +
    `var q=new URLSearchParams(l.search),cur=get(),car=q.get(P),held=null;` +
    // Kept from before there was a choice: held until Accept (dropped when declined), never left in the jar.
    `if(cur&&!ok){held=no?null:decodeURIComponent(cur);del();cur=null}` +
    // Carried from another of the sites: adopted only by a browser with no first touch here, and taken out of the
    // address either way, so a copied link doesn't pass it on.
    `if(car!==null){` +
    `if(!cur&&!held&&car.length<=${FIRST_TOUCH_ENCODED_MAX}&&/(^|&)[${Object.values(k).join('')}d]=/.test(car))held=car;` +
    `q.delete(P);var qs=q.toString();try{history.replaceState(null,'',l.pathname+(qs?'?'+qs:'')+l.hash)}catch(e){}}` +
    `if(!cur&&!held){var t=new URLSearchParams(),f={${k.source}:'utm_source',${k.medium}:'utm_medium',${k.campaign}:'utm_campaign',${k.ref}:'ref'};` +
    `for(var x in f){var v=clean(q.get(f[x]));if(v)t.set(x,v)}` +
    `var rh='';try{if(d.referrer){rh=new URL(d.referrer).hostname;if(rh===l.hostname)rh=''}}catch(e){}` +
    `rh=clean(rh);if(rh)t.set('${k.referrer}',rh);` +
    `var sg=l.pathname.split('/'),a=sg[1]||'',kd='';` +
    `if(/[?&]s=/.test(l.search)||sg[2]==='shared')kd='share';` +
    `else if(a==='embed')kd='embed';else if(a==='alternatives'||a==='compare')kd='comparison';` +
    `else if(a==='join')kd='invite';else if(a==='templates')kd='template';` +
    `if(kd)t.set('${k.landing}',kd);` +
    // A landing with nothing to say is still a first touch: Direct, kept as d=1.
    `held=t.toString()||'d=1'}` +
    `var S=${sites},on=false;` +
    `function own(h){if(h==='localhost'||h==='127.0.0.1')return l.hostname==='localhost'||l.hostname==='127.0.0.1';` +
    `for(var i=0;i<S.length;i++){if(h===S[i]||h.slice(-S[i].length-1)==='.'+S[i])return true}return false}` +
    `function listen(){if(on)return;on=true;` +
    `d.addEventListener('click',function(ev){try{var c=get();if(!c)return;var el=ev.target;` +
    `while(el&&!(el.nodeName==='A'&&el.href))el=el.parentNode;if(!el)return;` +
    `var u=new URL(el.href,l.href);if(!/^https?:$/.test(u.protocol)||u.host===l.host||!own(u.hostname)||u.searchParams.has(P)||u.searchParams.has('utm_source')||u.searchParams.has('ref'))return;` +
    `u.searchParams.set(P,decodeURIComponent(c));el.href=u.toString()}catch(e){}},true)}` +
    // Accepted: written now, or by the strip's Accept, which checks the opt-out again. Never over one already there.
    `function commit(){try{if(off()){mark('off');return}if(!get()&&held)set(held);held=null;if(get())listen()}catch(e){}}` +
    `if(ok)commit();else if(!no)w.${FIRST_TOUCH_COMMIT}=commit` +
    `}catch(e){}})();`
  );
}
