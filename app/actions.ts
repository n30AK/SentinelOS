'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export async function addHost(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim();
  const hostname = String(formData.get('hostname') ?? '').trim() || null;
  if (!name || name.length > 100) redirect('/?error=host');

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { error } = await supabase.from('hosts').insert({ name, hostname, owner_id: user.id });
  if (error) redirect('/?error=host');

  revalidatePath('/');
}
