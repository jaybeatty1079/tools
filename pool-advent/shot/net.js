// Sign-in (Google or an email link) and saving real results to the leaderboard through Supabase.
// Results always save on the device first; signing in later sends every real result that hasn't gone up yet.
// With no keys in config.js, Net.on is false and the game simply runs on this device.
(function () {
  const C = window.RACKED_CONFIG || {};
  // only on the live page and localhost: anywhere else (the review artifact) sign-in can't come back to the page
  const on = !!(C.url && C.key && window.supabase) && /(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
  const sb = on ? window.supabase.createClient(C.url, C.key, { auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true } }) : null;
  const key = door => 'racked-shot-d' + door;
  const read = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const back = () => location.origin + location.pathname;
  const Net = {
    on, email: on && !!C.email, fb: on && !!C.facebook,
    // Facebook's and Instagram's in-app browsers: Google refuses to sign in there, and a tapped email link opens in Safari instead
    inApp: /FBAN|FBAV|FB_IAB|Instagram/i.test(navigator.userAgent),
    async user() { if (!sb) return null; const { data } = await sb.auth.getSession(); return data.session?.user || null; },
    name() { try { return localStorage.getItem('racked-name') || ''; } catch (e) { return ''; } },
    setName(n) { try { localStorage.setItem('racked-name', n.trim().slice(0, 24)); } catch (e) {} },
    google() { return sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back() } }); },
    // Google sign-in without leaving the page (Jay, 2026-11-27: Google's screen said "to continue to ....supabase.co", which looks like spam and will
    // put people off). Google Identity Services hands this page an ID token and Supabase takes it, so Google's screen names this site and the app.
    // Needs googleClientId in config.js: the public client ID only, never the secret. Without it, or if Google's script is blocked, the page keeps
    // the redirect button above. Google's script is loaded here, on demand, so it is never fetched where the button cannot show.
    gis: on && !!C.googleClientId,
    async googleButton(el, fail) {
      if (!window.google?.accounts?.id) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = no; document.head.append(s); });
      const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
      // Google puts the hashed nonce inside the token; Supabase hashes the raw one and compares. A new pair after every answer, so none is used twice.
      const raw = hex(crypto.getRandomValues(new Uint8Array(16))), hashed = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)));
      google.accounts.id.initialize({ client_id: C.googleClientId, nonce: hashed, callback: async resp => {
        const { error } = await sb.auth.signInWithIdToken({ provider: 'google', token: resp.credential, nonce: raw });
        if (error) fail(error);
        Net.googleButton(el, fail).catch(() => {});
      } });
      google.accounts.id.renderButton(el, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill' });
    },
    facebook() { return sb.auth.signInWithOAuth({ provider: 'facebook', options: { redirectTo: back(), scopes: 'email' } }); },
    // Email sign-in by a 6-digit code typed on this page, so it works inside the Facebook app too
    sendCode(addr) { return sb.auth.signInWithOtp({ email: addr, options: { shouldCreateUser: true } }); },
    verifyCode(addr, code) { return sb.auth.verifyOtp({ email: addr, token: String(code).trim(), type: 'email' }); },
    // Deletes this player's scores, name and sign-in account on the server, then this device's copy
    async deleteMe() {
      const { error } = await sb.functions.invoke('submit', { body: { delete: true } });
      if (error) return false;
      await sb.auth.signOut();
      for (const k of Object.keys(localStorage)) if (k.startsWith('racked')) localStorage.removeItem(k);
      return true;
    },
    signOut() { return sb.auth.signOut(); },
    // Play counter (backend/plays.sql): event + table + a random device ID, live page only, no sign-in needed. Never blocks the game.
    count(event, door) {
      if (!C.url || !C.key || !/(^|\.)github\.io$/.test(location.hostname)) return;
      let device = '';
      try { device = localStorage.getItem('racked-device') || crypto.randomUUID(); localStorage.setItem('racked-device', device); } catch (e) { return; }
      fetch(C.url + '/rest/v1/plays', { method: 'POST', keepalive: true,
        headers: { apikey: C.key, Authorization: 'Bearer ' + C.key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ event, door: door || null, device }) }).catch(() => {});
    },
    async saveName(n) { Net.setName(n); if (sb && await Net.user()) await sb.functions.invoke('submit', { body: { name: Net.name() } }); },
    // Sends one door's real result. Resolves to the server's answer, or null if not signed in or offline (it stays queued).
    // part: which shot of the table, counted from 0 (tables 1 to 12 have several; each shot's first real try is its own leaderboard row).
    async submit(shot, real, part = 0) {
      if (!sb || !real?.strokes || real.synced || part > 0 && !C.parts || !(await Net.user())) return null; // C.parts: the 2026-12-06 server change is live
      const { data, error } = await sb.functions.invoke('submit', { body: { door: shot.door, part: part + 1, strokes: real.strokes, name: Net.name() || undefined } });
      if (error) return null;
      const rec = read(key(shot.door)), first = rec.parts?.[part]?.first;
      if (first) { first.synced = true; first.server = data; }
      if (part === 0 && rec.real) { rec.real.synced = true; rec.real.server = data; }
      if (first || rec.real) write(key(shot.door), rec);
      return data;
    },
    async syncAll() {
      let n = 0;
      for (let d = 1; d <= 24; d++) {
        const rec = read(key(d)), firsts = rec.parts ? Object.keys(rec.parts).map(i => [+i, rec.parts[i].first]) : [[0, rec.real]];
        for (const [i, r] of firsts) if ((i === 0 || C.parts) && r?.strokes && !r.synced && !r.eye && !(i === 0 && rec.real?.synced) && await Net.submit({ door: d }, r, i)) n++;
      }
      return n;
    },
    // The standings (backend/progress.sql): one line a table played, { door, done, tries }. Sent only when it changed since the last send.
    async progress(rows) {
      if (!sb || !rows.length || !(await Net.user())) return false;
      const sig = JSON.stringify([Net.name(), rows]);
      try { if (localStorage.getItem('racked-progress-sent') === sig) return false; } catch (e) {}
      const { error } = await sb.rpc('save_progress', { p_name: Net.name() || null, p_tables: rows });
      if (error) return false;
      try { localStorage.setItem('racked-progress-sent', sig); } catch (e) {}
      return true;
    },
    // Name-only sign-in (Supabase anonymous sign-in), for players inside Facebook where Google refuses and email is off. Needs C.anon and the
    // "Allow anonymous sign-ins" switch in Supabase. The account lives in this browser only, like the game's own progress.
    anon: on && !!C.anon,
    async joinByName(n) { Net.setName(n); const { error } = await sb.auth.signInAnonymously(); if (error) return false; return true; },
    onChange(fn) { if (sb) sb.auth.onAuthStateChange((ev, session) => setTimeout(() => fn(session?.user || null), 0)); }
  };
  window.Net = Net;
})();
