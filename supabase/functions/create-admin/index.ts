import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    // Verify caller is an admin using their JWT
    const authHeader = req.headers.get('authorization') ?? '';
    const callerClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { authorization: authHeader } } },
    );
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) return json({ error: 'Unauthorized' }, 401);

    const { data: callerProfile } = await callerClient.from('profiles').select('role').eq('id', caller.id).single();
    if (callerProfile?.role !== 'admin') return json({ error: 'Forbidden' }, 403);

    const { name, email, password, phone, business } = await req.json();
    if (!name || !email || !password) return json({ error: 'name, email and password are required' }, 400);

    // Use service role to create the auth user
    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: newUser, error: createError } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createError) return json({ error: createError.message }, 400);

    const { error: profileError } = await serviceClient.from('profiles').insert({
      id: newUser.user.id,
      email,
      name,
      business: business ?? '',
      phone: phone ?? '',
      role: 'admin',
      status: 'approved',
      business_id: null,
    });
    if (profileError) {
      // Roll back auth user if profile insert fails
      await serviceClient.auth.admin.deleteUser(newUser.user.id);
      return json({ error: profileError.message }, 500);
    }

    return json({ id: newUser.user.id });
  } catch (e: any) {
    return json({ error: e.message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}
