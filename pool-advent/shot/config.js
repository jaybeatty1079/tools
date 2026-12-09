// Supabase project for sign-in and the leaderboard. Both values are public by design (the publishable/anon key).
// NEVER put the secret / service_role key here. Leave both empty and the game runs on each player's device only.
window.RACKED_CONFIG = {
  url: 'https://guvygqhnfvxhyhuhpaty.supabase.co',  // https://xxxx.supabase.co
  key: 'sb_publishable_M_-J5N2HMuHtTLYC8evWEw_aU_sdZDW',  // sb_publishable_... (or the legacy anon key)
  googleClientId: '651786349162-qh6kijjnqbmsu9jd2blllmro4sq10f6t.apps.googleusercontent.com',  // public; Google's on-page sign-in button
  email: false,     // true once the custom email sender (Resend) is set up in Supabase
  facebook: false,  // true once the Facebook app is live and turned on in Supabase
  anon: true,       // true once "Allow anonymous sign-ins" is on in Supabase (Authentication > Sign In / Providers): name-only sign-in, works inside Facebook
  parts: false,     // true once backend/schema.sql's 2026-12-06 lines and the new submit function are live: every shot of tables 1 to 12 sends its first try
  page: 'https://www.facebook.com/profile.php?id=100057545105479'          // Jay's Facebook page, for the "Follow for drills" links
};
