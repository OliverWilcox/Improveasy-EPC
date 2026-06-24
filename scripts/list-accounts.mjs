// Usage: node scripts/list-accounts.mjs
// Lists all user accounts from Supabase profiles table.
// If results are empty, replace ANON_KEY with your service_role key from
// Supabase dashboard → Project Settings → API → service_role secret.

const SUPABASE_URL = 'https://pivyavmlmjfhemecpjre.supabase.co';
const KEY = process.env.SUPABASE_SERVICE_KEY
  || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBpdnlhdm1sbWpmaGVtZWNwanJlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2ODEwNDUsImV4cCI6MjA5MjI1NzA0NX0.L4Yu2_jR_bYcau3IA7yzdVVtQWhounDg0LHfnFGeqGU';

const res = await fetch(
  `${SUPABASE_URL}/rest/v1/profiles?select=id,name,email,business,role,status,referrer_code,created_at&order=created_at.asc`,
  { headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' } }
);

if (!res.ok) {
  console.error('Error:', res.status, await res.text());
  process.exit(1);
}

const accounts = await res.json();

if (!accounts.length) {
  console.log('No accounts found (may need service_role key to bypass RLS — see script comments)');
  process.exit(0);
}

const pad = (s, n) => String(s ?? '—').padEnd(n);

console.log(`\n${'#'.padEnd(3)} ${'Name'.padEnd(22)} ${'Email'.padEnd(32)} ${'Business'.padEnd(22)} ${'Role'.padEnd(7)} ${'Status'.padEnd(10)} ${'Referrer Code'.padEnd(10)} Created`);
console.log('─'.repeat(125));

accounts.forEach((a, i) => {
  const date = new Date(a.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  console.log(
    `${pad(i + 1, 3)} ${pad(a.name, 22)} ${pad(a.email, 32)} ${pad(a.business, 22)} ${pad(a.role, 7)} ${pad(a.status, 10)} ${pad(a.referrer_code, 14)} ${date}`
  );
});

console.log(`\nTotal: ${accounts.length} account${accounts.length === 1 ? '' : 's'}\n`);
