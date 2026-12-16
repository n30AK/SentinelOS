'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { generateAgentToken, hashAgentToken } from '@/lib/tokens';
import { setTokenFlash } from '@/lib/token-flash';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function addHost(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim();
  const hostname = String(formData.get('hostname') ?? '').trim() || null;
  if (!name || name.length > 100) redirect('/?error=host');

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const token = generateAgentToken();
  const { data, error } = await supabase
    .from('hosts')
    .insert({ name, hostname, owner_id: user.id, token_hash: hashAgentToken(token) })
    .select('id')
    .single();
  if (error || !data) redirect('/?error=host');

  await setTokenFlash(data.id, token);
  revalidatePath('/');
  redirect(`/hosts/${data.id}`);
}

export async function rotateToken(hostId: string, _formData: FormData) {
  if (!UUID.test(hostId)) redirect('/?error=host');

  const supabase = await createClient();
  const token = generateAgentToken();
  const { data, error } = await supabase
    .from('hosts')
    .update({ token_hash: hashAgentToken(token) })
    .eq('id', hostId)
    .select('id')
    .maybeSingle();
  if (error || !data) redirect(`/hosts/${hostId}?error=rotate`);

  await setTokenFlash(hostId, token);
  revalidatePath(`/hosts/${hostId}`);
  redirect(`/hosts/${hostId}`);
}

export async function acknowledgeEvent(eventId: number, _formData: FormData) {
  const supabase = await createClient();
  await supabase
    .from('events')
    .update({ acknowledged_at: new Date().toISOString() })
    .eq('id', eventId);
  revalidatePath('/');
}
