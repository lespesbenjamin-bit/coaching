import { redirect } from 'next/navigation';
import { sessionClient } from '@/lib/supabase/server';
import { getAdminUser } from '@/lib/auth';

async function login(formData: FormData) {
  'use server';
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const supa = await sessionClient();
  const { error } = await supa.auth.signInWithPassword({ email, password });
  if (error) redirect('/admin/login?e=1');
  if (!(await getAdminUser())) { await supa.auth.signOut(); redirect('/admin/login?e=2'); }
  redirect('/admin');
}

export const metadata = { title: 'Connexion administrateur', robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <main className="coach-login"><div className="wrap" style={{ maxWidth: 420 }}>
      <div className="coach-logo">CP</div><h1>Espace coach</h1><p className="muted">Coach Padel Toulouse · Ace Padel Club</p>
      {e && <div className="notice bad">{e === '2' ? 'Ce compte n’a pas accès à l’administration.' : 'Identifiants incorrects.'}</div>}
      <form action={login} className="panel form" style={{ gridTemplateColumns: '1fr' }}>
        <label>E-mail<input name="email" type="email" required autoComplete="username" /></label>
        <label>Mot de passe<input name="password" type="password" required autoComplete="current-password" /></label>
        <button className="btn">Se connecter</button>
      </form>
    </div></main>
  );
}
